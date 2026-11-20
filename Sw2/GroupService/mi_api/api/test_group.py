from django.test import TestCase
from uuid import uuid4
from rest_framework.test import APIClient
from .models import Group, GroupMember, Permission


TOKEN = 'test-token'


class GroupServiceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        Permission.objects.get_or_create(name='admin')

    def test_reintento_devuelve_los_grupos_eliminados_en_la_primera_llamada(self):
        orphan = Group.objects.create(name='Solo', id_user=1)
        shared = Group.objects.create(name='Banda', id_user=1)
        reader = Permission.objects.create(name='reader')
        GroupMember.objects.create(group=shared, id_user=2, permission=reader)

        url = f'/api/groups/users/1/deletions/{uuid4()}/'
        payload = {'delete_orphaned_groups': True}
        first = self.client.post(url, payload, format='json', HTTP_AUTHORIZATION=TOKEN)
        retry = self.client.post(url, payload, format='json', HTTP_AUTHORIZATION=TOKEN)

        self.assertEqual(first.status_code, 200)
        self.assertEqual(first.data['deleted_group_ids'], [orphan.pk])
        self.assertEqual(retry.data, first.data)
        shared.refresh_from_db()
        self.assertEqual(shared.id_user, 2)
        self.assertTrue(GroupMember.objects.filter(group=shared, id_user=2, permission__name='admin').exists())

    def test_crear_grupo_exitosamente(self):
        response = self.client.post(
            '/api/groups/create/',
            {'name': 'Grupo de prueba', 'user_id': 1},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data['success'])
        self.assertTrue(
            GroupMember.objects.filter(
                group__name='Grupo de prueba',
                id_user=1,
            ).exists()
        )

    def test_crear_grupo_sin_nombre_retorna_422(self):
        response = self.client.post(
            '/api/groups/create/',
            {'name': '', 'user_id': 1},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )

        self.assertEqual(response.status_code, 422)
        self.assertFalse(response.data['success'])

    def test_crear_grupo_sin_token_retorna_401(self):
        response = self.client.post(
            '/api/groups/create/',
            {'name': 'Grupo de prueba', 'user_id': 1},
            format='json',
        )

        self.assertEqual(response.status_code, 401)

    def post_group(self, path, **data):
        return self.client.post('/api/groups/' + path, data, format='json', HTTP_AUTHORIZATION=TOKEN)

    def test_invitation_requires_recipient_consent(self):
        group = Group.objects.create(name='Banda', id_user=1)
        GroupMember.objects.create(group=group, id_user=1, permission=Permission.objects.get(name='admin'))
        Permission.objects.create(name='reader')
        url = f'{group.pk}/members/add/'
        data = dict(user_id=1, id_user=2, permission='reader')
        self.assertEqual(self.post_group(url, **data).status_code, 201)
        self.assertEqual(self.post_group(url, **data).status_code, 409)
        self.assertFalse(group.members.filter(id_user=2).exists())
        invite = group.invitations.get()
        respond = f'{group.pk}/invitations/{invite.pk}/'
        self.assertEqual(self.post_group(respond, user_id=1, action='accept').status_code, 403)
        self.assertEqual(self.post_group(respond, user_id=2, action='accept', blocked_senders=[1]).status_code, 403)
        self.assertFalse(group.members.filter(id_user=2).exists())
        self.assertEqual(self.post_group(respond, user_id=2, action='accept').status_code, 200)
        self.assertEqual(group.members.get(id_user=2).permission.name, 'reader')
        self.assertFalse(group.invitations.exists())
        self.assertEqual(self.post_group(f'{group.pk}/leave/', user_id=2).status_code, 200)
        for actor, action in [(2, 'reject'), (1, 'cancel')]:
            self.assertEqual(self.post_group(url, **data).status_code, 201)
            respond = f'{group.pk}/invitations/{group.invitations.get().pk}/'
            self.assertEqual(self.post_group(respond, user_id=actor, action=action).status_code, 200)
            self.assertFalse(group.members.filter(id_user=2).exists())

    def test_last_admin_transfers_before_leaving(self):
        group = Group.objects.create(name='Banda', id_user=1)
        GroupMember.objects.create(group=group, id_user=1, permission=Permission.objects.get(name='admin'))
        GroupMember.objects.create(group=group, id_user=2, permission=Permission.objects.create(name='reader'))
        path = f'{group.pk}/leave/'
        self.assertEqual(self.post_group(path, user_id=1).status_code, 409)
        self.assertEqual(self.post_group(path, user_id=1, successor_id=2).status_code, 200)
        group.refresh_from_db()
        self.assertEqual(group.id_user, 2)
        self.assertEqual(group.members.get().permission.name, 'admin')
        self.assertEqual(self.post_group(path, user_id=2).status_code, 409)
        from unittest.mock import patch
        import requests
        with patch('api.views.requests.post', side_effect=requests.ConnectionError):
            self.assertEqual(self.post_group(path, user_id=2, delete_empty=True).status_code, 503)
            self.assertTrue(Group.objects.filter(pk=group.pk).exists())
        with patch('api.views.requests.post'):
            self.assertEqual(self.post_group(path, user_id=2, delete_empty=True).status_code, 200)
            self.assertFalse(Group.objects.filter(pk=group.pk).exists())

    def test_moderation_read_requires_service_token_and_preserves_group(self):
        group = Group.objects.create(name='Repertorio', id_user=1)
        path = f'/api/groups/internal/moderation/{group.pk}/'
        self.assertEqual(self.client.get(path).status_code, 401)
        response = self.client.get(path, HTTP_AUTHORIZATION=TOKEN)
        self.assertEqual(response.data['group'], {'id': group.pk, 'name': 'Repertorio'})
        self.assertTrue(Group.objects.filter(pk=group.pk).exists())
