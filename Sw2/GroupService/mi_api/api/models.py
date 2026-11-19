from django.db import models

class AccountDeletionReceipt(models.Model):
    operation_id = models.UUIDField(primary_key=True)
    result = models.JSONField(default=dict)


class Permission(models.Model):
    name = models.CharField(max_length = 50, unique = True)

    class Meta:
        db_table = 'permissions'

    def __str__(self):
        return self.name
    

class Group(models.Model):
    name = models.CharField(max_length=100)
    id_user = models.IntegerField()
    created_at = models.DateTimeField(auto_now_add = True)

    class Meta:
        db_table = 'groups'

    def __str__(self):
        return self.name
    
class GroupMember(models.Model):
    group = models.ForeignKey(Group, on_delete = models.CASCADE, related_name='members')
    permission = models.ForeignKey(Permission, on_delete=models.PROTECT, related_name='members')
    id_user = models.IntegerField()

    class Meta:
        db_table = 'group_members'
        unique_together = ('group', 'id_user')

    def __str__(self):
        return f'User {self.id_user} in {self.group.name}'


class GroupInvitation(models.Model):
    group = models.ForeignKey(Group, on_delete=models.CASCADE, related_name='invitations')
    recipient = models.PositiveIntegerField()
    sender = models.PositiveIntegerField()
    permission = models.ForeignKey(Permission, on_delete=models.PROTECT)

    class Meta:
        unique_together = ('group', 'recipient')
