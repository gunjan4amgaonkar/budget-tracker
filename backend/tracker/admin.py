from django.contrib import admin

from .models import Account, Budget, Category, CategoryRule, Goal, Transaction

admin.site.register(Account)
admin.site.register(Category)
admin.site.register(Budget)
admin.site.register(CategoryRule)
admin.site.register(Goal)


@admin.register(Transaction)
class TransactionAdmin(admin.ModelAdmin):
    list_display = ("date", "description", "amount", "type", "category", "account", "user")
    list_filter = ("type", "account", "source")
    search_fields = ("description",)
