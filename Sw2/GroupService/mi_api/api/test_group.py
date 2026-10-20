from django.test import TestCase
from rest_framework.test import APIClient
from .models import Group, GroupMember, Permission


TOKEN = 'test-token'


class GroupServiceTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        Permission.objects.get_or_create(name='admin')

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