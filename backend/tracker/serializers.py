from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .models import Account, Budget, Category, Transaction

User = get_user_model()


def _unique_name(serializer, model, value, message):
    user = serializer.context["request"].user
    value = value.strip()
    qs = model.objects.filter(user=user, name__iexact=value)
    if serializer.instance:
        qs = qs.exclude(pk=serializer.instance.pk)
    if qs.exists():
        raise serializers.ValidationError(message)
    return value


class RegisterSerializer(serializers.Serializer):
    username = serializers.CharField(max_length=150)
    email = serializers.EmailField(required=False, allow_blank=True)
    password = serializers.CharField(write_only=True, min_length=8)

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError("This username is already taken.")
        return value

    def validate_password(self, value):
        try:
            validate_password(value)
        except DjangoValidationError as e:
            raise serializers.ValidationError(list(e.messages))
        return value


class AccountSerializer(serializers.ModelSerializer):
    class Meta:
        model = Account
        fields = ["id", "name", "bank", "kind"]

    def validate_name(self, value):
        return _unique_name(self, Account, value, "You already have an account with this name.")


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "color"]

    def validate_name(self, value):
        return _unique_name(self, Category, value, "You already have a category with this name.")


class TransactionSerializer(serializers.ModelSerializer):
    account_name = serializers.SerializerMethodField()
    category_name = serializers.SerializerMethodField()
    category_color = serializers.SerializerMethodField()

    class Meta:
        model = Transaction
        fields = [
            "id", "account", "account_name", "date", "description", "amount", "type", "direction",
            "category", "category_name", "category_color", "balance", "reference", "source",
        ]
        read_only_fields = ["balance", "reference", "source"]

    def get_account_name(self, obj):
        return obj.account.name

    def get_category_name(self, obj):
        return obj.category.name if obj.category else None

    def get_category_color(self, obj):
        return obj.category.color if obj.category else None

    def validate_account(self, value):
        if value.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Unknown account.")
        return value

    def validate_category(self, value):
        if value is not None and value.user_id != self.context["request"].user.id:
            raise serializers.ValidationError("Unknown category.")
        return value

    def validate_amount(self, value):
        if value <= 0:
            raise serializers.ValidationError("Amount must be more than zero.")
        return value


class BudgetSerializer(serializers.ModelSerializer):
    category_name = serializers.SerializerMethodField()

    class Meta:
        model = Budget
        fields = ["id", "category", "category_name", "monthly_limit"]

    def get_category_name(self, obj):
        return obj.category.name

    def validate_category(self, value):
        user = self.context["request"].user
        if value.user_id != user.id:
            raise serializers.ValidationError("Unknown category.")
        qs = Budget.objects.filter(user=user, category=value)
        if self.instance:
            qs = qs.exclude(pk=self.instance.pk)
        if qs.exists():
            raise serializers.ValidationError("A budget for this category already exists.")
        return value

    def validate_monthly_limit(self, value):
        if value <= 0:
            raise serializers.ValidationError("Budget must be more than zero.")
        return value
