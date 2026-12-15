from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import IntegrityError, transaction
from rest_framework import serializers


def display_name(user):
    return user.get_full_name() or user.email or user.username


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False)


class RegisterSerializer(serializers.Serializer):
    name = serializers.CharField(max_length=150)
    email = serializers.EmailField(max_length=150)  # also the username, which allows 150
    password = serializers.CharField(trim_whitespace=False, max_length=128)

    email_taken = "An account with this email already exists."

    def validate_email(self, value):
        email = value.lower()
        if get_user_model().objects.filter(username=email).exists():
            raise serializers.ValidationError(self.email_taken)
        return email

    def validate(self, data):
        # Needs the other fields, to reject passwords that resemble them.
        user = get_user_model()(username=data["email"], email=data["email"], first_name=data["name"])
        try:
            validate_password(data["password"], user)
        except DjangoValidationError as error:
            raise serializers.ValidationError({"password": error.messages})
        return data

    def create(self, data):
        try:
            with transaction.atomic():
                return get_user_model().objects.create_user(
                    username=data["email"],
                    email=data["email"],
                    password=data["password"],
                    first_name=data["name"],
                )
        except IntegrityError:  # two sign-ups with the same email at the same moment
            raise serializers.ValidationError({"email": [self.email_taken]})


class UserSerializer(serializers.ModelSerializer):
    name = serializers.SerializerMethodField()

    class Meta:
        model = get_user_model()
        fields = ["id", "email", "name"]

    def get_name(self, user):
        return display_name(user)
