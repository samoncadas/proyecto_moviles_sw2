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
