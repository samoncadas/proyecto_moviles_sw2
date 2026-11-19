from . import views
from django.urls import path

urlpatterns = [
    path('invitations/', views.invitations),
    path('<int:group_id>/invitations/<int:invitation_id>/', views.resolve_invitation),
    path('<int:group_id>/leave/', views.leave_group),
    path('', views.list_groups, name = 'list_groups'),
    path('create/', views.create_group, name = 'create_group'),
    path('users/<int:user_id>/prepare-deletion/', views.prepare_user_deletion, name='prepare_user_deletion'),
    path('users/<int:user_id>/deletions/<uuid:operation_id>/', views.apply_account_deletion),
    path('<int:group_id>/', views.get_group, name = 'get_group'),
    path('<int:group_id>/update/', views.update_group, name = 'update_group'),
    path('<int:group_id>/delete/', views.delete_group, name = 'delete_group'),
    path('<int:group_id>/members/add/', views.add_member, name = 'add_member'),
    path('<int:group_id>/members/<int:user_id>/permission/', views.update_member_permission, name = 'update_member_permission'),
    path('<int:group_id>/members/<int:user_id>/remove/', views.remove_member, name = 'remove_member'),
    path('internal/moderation/<int:group_id>/', views.remove_group_for_moderation, name='remove_group_for_moderation'),
]
