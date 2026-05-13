from django.test import TestCase, override_settings
from rest_framework.test import APIClient
from .models import Group, GroupMember, Permission

TOKEN = 'test-token'


@override_settings(SERVICE_TOKEN=TOKEN)
class GroupServiceTests(TestCase):

    def setUp(self):
        self.client = APIClient()
        Permission.objects.get_or_create(name='admin')
        Permission.objects.get_or_create(name='reader')

    # Test 5
    def test_crear_grupo_exitosamente(self):
        response = self.client.post(
            '/api/groups/create/',
            {'name': 'Grupo de Prueba', 'user_id': 1},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )
        self.assertEqual(response.status_code, 201)
        self.assertTrue(response.data['success'])
        self.assertTrue(GroupMember.objects.filter(id_user=1).exists())

    # Test 6
    def test_crear_grupo_sin_nombre_retorna_422(self):
        response = self.client.post(
            '/api/groups/create/',
            {'name': '', 'user_id': 1},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )
        self.assertEqual(response.status_code, 422)
        self.assertFalse(response.data['success'])

    # Test 7
    def test_listar_grupos_del_usuario(self):
        self.client.post(
            '/api/groups/create/',
            {'name': 'Mi Grupo', 'user_id': 99},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )
        response = self.client.get(
            '/api/groups/',
            {'user_id': 99},
            HTTP_AUTHORIZATION=TOKEN,
        )
        self.assertEqual(response.status_code, 200)
        self.assertTrue(response.data['success'])
        self.assertEqual(len(response.data['groups']), 1)

    # Test 8
    def test_eliminar_grupo_no_autorizado_retorna_403(self):
        create_resp = self.client.post(
            '/api/groups/create/',
            {'name': 'Grupo Ajeno', 'user_id': 10},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )
        group_id = create_resp.data['group']['id']
        response = self.client.delete(
            f'/api/groups/{group_id}/delete/',
            {'user_id': 99},
            format='json',
            HTTP_AUTHORIZATION=TOKEN,
        )
        self.assertEqual(response.status_code, 403)
