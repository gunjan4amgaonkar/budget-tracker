from django.urls import include, path
from rest_framework.routers import DefaultRouter
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

from . import views

router = DefaultRouter()
router.register("accounts", views.AccountViewSet, basename="account")
router.register("categories", views.CategoryViewSet, basename="category")
router.register("transactions", views.TransactionViewSet, basename="transaction")
router.register("budgets", views.BudgetViewSet, basename="budget")
router.register("goals", views.GoalViewSet, basename="goal")

urlpatterns = [
    path("auth/register/", views.RegisterView.as_view()),
    path("auth/login/", TokenObtainPairView.as_view()),
    path("auth/refresh/", TokenRefreshView.as_view()),
    path("auth/me/", views.MeView.as_view()),
    path("auth/forgot/", views.ForgotPasswordView.as_view()),
    path("auth/recovery-code/", views.RecoveryCodeView.as_view()),
    path("import/", views.ImportView.as_view()),
    path("summary/", views.SummaryView.as_view()),
    path("demo/", views.DemoView.as_view()),
    path("recurring/", views.RecurringView.as_view()),
    path("alerts/", views.AlertsView.as_view()),
    path("assistant/chat/", views.AssistantChatView.as_view()),
    path("export/", views.ExportView.as_view()),
    # These must come before the router, otherwise "bulk" / "status" would be read as an id.
    path("transactions/bulk/", views.BulkTransactionsView.as_view()),
    path("budgets/status/", views.BudgetStatusView.as_view()),
    path("", include(router.urls)),
]
