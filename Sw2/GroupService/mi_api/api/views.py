from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import Group, GroupMember, Permission
import requests
import os

AUTH_SERVICE_URL = os.getenv('AUTH_SERVICE_URL', 'http://localhost:8000')

def get_user_from_token(request):
    token = request.headers.get('Authorization', '')
    if not token:
        return None
    
    try:
        response = requests.get(
            f'{AUTH_SERVICE_URL}/api/auth/me',
            headers = {'Authorization': token}
        )

        if response.status_code == 200:
            return response.json().get('user')
        
        return None
    except Exception:
        return None
    

@api_view(['GET'])
def list_groups(request):
    user = get_user_from_token(request)

    if not user:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    memberships = GroupMember.objects.filter(id_user = user['id']).select_related('group', 'permission')
    data = [{
        'id': m.group.id,
        'name': m.group.name,
        'permission': m.permission.name,
    } for m in memberships]

    return Response({'success': True, 'groups': data})

@api_view(['POST'])
def create_group(request):
    user = get_user_from_token(request)
    if not user:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    name = request.data.get('name', '').strip()
    if not name:
        return Response({'success': False, 'errors':{'name': 'Se requiere el nombre para crear el grupo'}}, status = 422)
    
    group = Group.objects.create(name = name, id_user = user['id'])

    admin_permission = Permission.objects.get(name = 'admin')
    GroupMember.objects.create(group = group, id_user = user['id'], permission = admin_permission)

    return Response({
        'success': True,
        'message': 'Grupo creado exitosamente',
        'group': {'id': group.id, 'name': group.name}
    }, status = 201)

@api_view(['GET'])
def get_group(request, group_id):
    user = get_user_from_token(request)

    if not user:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    is_member = GroupMember.objects.filter(group = group, id_user = user['id']).exists()

    if not is_member:
        return Response({'success': False, 'message': 'No perteneces a este grupo'}, status = 403)
    
    members = GroupMember.objects.filter(group = group).select_related('permission')

    return Response({
        'success': True,
        'group':{
            'id': group.id,
            'name': group.name,
            'members': [{
                'id_user': m.id_user,
                'permission': m.permission.name,
            } for m in members]
        }
    })

@api_view(['PUT'])
def update_group(request, group_id):
    user = get_user_from_token(request)

    if not user:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id= group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    if group.id_user != user['id']:
        return Response({'success': False, 'message': 'Solo el creador puede editar el grupo'}, status = 403)
    
    group.name = request.data.get('name', group.name).strip()
    group.save()
    return Response({'success': True, 'message': 'Grupo Actualizado Correctamente'})

@api_view(['DELETE'])
def delete_group(request, group_id):
    user = get_user_from_token(request)
    if not user:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo inexistente'}, status = 404)
    
    if group.id_user != user['id']:
        return Response({'success': False, 'message': 'Solo el creador puede eliminar el grupo'}, status = 403)
    
    group.delete()
    return Response({'success': True, 'message': 'Grupo eliminado correctamente'})




@api_view(['POST'])
def add_member(request, group_id):
    user = get_user_from_token(request)

    if not user:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = user['id']).select_related('permission').first()

    if not requester or requester.permission.name != 'admin':
        return Response({'success': False, 'message': 'Solo el admin del grupo puede invitar miembros'}, status = 403)
    
    new_user_id = request.data.get('id_user')
    permission_name = request.data.get('permission', 'reader')

    if not new_user_id:
        return Response({'success': False, 'errors': {'el id_user es requerido'}}, status = 402)
    
    if GroupMember.objects.filter(group = group, id_user = new_user_id).exists():
        return Response({'success': False, 'message': 'El usuario ya es miembro del grupo'}, status = 409)
    
    try:
        permission = Permission.objects.get(name = permission_name)
    except Permission.DoesNotExist:
        return Response({'success': False, 'message': 'Permiso inválido'}, status = 402)
    
    GroupMember.objects.create(group = group, id_user = new_user_id, permission = permission)
    return Response({'succes': True, 'message': 'Miembro agregado correctamente'}, status = 201)

@api_view(['PUT'])
def update_member_permission(request, group_id, user_id):
    user = get_user_from_token(request)
    if not user:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = user['id']).select_related('permission').first()

    if not requester or requester.permission.name != 'admin':
        return Response({'success': False, 'message': 'Solo el admin puede modificar los permisos'}, status = 404)
    
    try:
        member = GroupMember.objects.get(group = group, id_user = user_id)
    
    except GroupMember.DoesNotExist:
        return Response({'success': False, 'message': 'Miembro no encontrado'}, status = 404)
    
    permission_name = request.data.get('permission')

    try:
        permission = Permission.objects.get(name = permission_name)
    except Permission.DoesNotExist:
        return Response({'success': False, 'message': 'Permiso inválido'}, status = 422)
    
    member.permission = permission
    member.save()
    return Response({'success': True, 'message': 'Permiso actualizado correctamente'})

@api_view(['DELETE'])
def remove_member(request, group_id, user_id):
    user = get_user_from_token(request)
    if not user:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id=group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = user['id']).select_related('permission').first()
    if not requester or requester.permission.name != 'admin':
        return Response({'success': False, 'message': 'Solo el admin puede eliminar miembros'}, status=403)
    
    
    try:
        member = GroupMember.objects.get(group = group, id_user = user_id)
    
    except GroupMember.DoesNotExist:
        return Response({'success': False, 'message': 'Miembro no encontrado'}, status = 404)
    
    member.delete()
    return Response({'success': True, 'message': 'Miembro eliminado correctamente'})