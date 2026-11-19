from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status
from .models import AccountDeletionReceipt, Group, GroupMember, Permission
from django.db.models import Q
from django.db import transaction
import requests
import os
from .decorators import require_token

AUTH_SERVICE_URL = os.getenv('AUTH_SERVICE_URL', 'http://127.0.0.1:8001')
    
@api_view(['GET'])
@require_token
def list_groups(request):
    requester_id = request.GET.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    memberships = GroupMember.objects.filter(id_user = requester_id).select_related('group', 'permission')
    data = [{
        'id': m.group.id,
        'name': m.group.name,
        'permission': m.permission.name,
    } for m in memberships]

    return Response({'success': True, 'groups': data})

@api_view(['POST'])
@require_token
def create_group(request):
    requester_id = request.data.get('user_id')
    if not requester_id:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    name = request.data.get('name', '').strip()
    if not name:
        return Response({'success': False, 'errors':{'name': 'Se requiere el nombre para crear el grupo'}}, status = 422)
    
    group = Group.objects.create(name = name, id_user = requester_id)

    admin_permission = Permission.objects.get(name = 'admin')
    GroupMember.objects.create(group = group, id_user = requester_id, permission = Permission.objects.get(name = 'admin'))

    return Response({
        'success': True,
        'message': 'Grupo creado exitosamente',
        'group': {'id': group.id, 'name': group.name}
    }, status = 201)

@api_view(['GET'])
@require_token
def get_group(request, group_id):
    requester_id = request.GET.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    is_member = GroupMember.objects.filter(group = group, id_user = requester_id).exists()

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
@require_token
def update_group(request, group_id):
    requester_id = request.data.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id= group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    if int(group.id_user) != int(requester_id):
        return Response({'success': False, 'message': 'Solo el creador puede editar el grupo'}, status = 403)
    
    group.name = request.data.get('name', group.name).strip()
    group.save()
    return Response({'success': True, 'message': 'Grupo Actualizado Correctamente'})

@api_view(['DELETE'])
@require_token
def delete_group(request, group_id):
    requester_id = request.data.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No Autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo inexistente'}, status = 404)
    
    if int(group.id_user) != int(requester_id):
        return Response({'success': False, 'message': 'Solo el creador puede eliminar el grupo'}, status = 403)
    
    group.delete()
    return Response({'success': True, 'message': 'Grupo eliminado correctamente'})




@api_view(['POST'])
@require_token
def add_member(request, group_id):
    requester_id = request.data.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = requester_id).select_related('permission').first()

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
    return Response({'success': True, 'message': 'Miembro agregado correctamente'}, status = 201)

@api_view(['PUT'])
@require_token
def update_member_permission(request, group_id, user_id):
    requester_id = request.data.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id = group_id)
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = requester_id).select_related('permission').first()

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
@require_token
def remove_member(request, group_id, user_id):
    requester_id = request.data.get('user_id')

    if not requester_id:
        return Response({'success': False, 'message': 'No autorizado'}, status = 401)
    
    try:
        group = Group.objects.get(id=group_id)
    
    except Group.DoesNotExist:
        return Response({'success': False, 'message': 'Grupo no encontrado'}, status = 404)
    
    requester = GroupMember.objects.filter(group = group, id_user = requester_id).select_related('permission').first()
    if not requester or requester.permission.name != 'admin':
        return Response({'success': False, 'message': 'Solo el admin puede eliminar miembros'}, status=403)
    
    
    try:
        member = GroupMember.objects.get(group = group, id_user = user_id)
    
    except GroupMember.DoesNotExist:
        return Response({'success': False, 'message': 'Miembro no encontrado'}, status = 404)
    
    member.delete()
    return Response({'success': True, 'message': 'Miembro eliminado correctamente'})

@api_view(['POST'])
@require_token
def prepare_user_deletion(request, user_id):
    return _prepare_user_deletion(request, user_id)


@api_view(['POST'])
@require_token
@transaction.atomic
def apply_account_deletion(request, user_id, operation_id):
    receipt, created = AccountDeletionReceipt.objects.select_for_update().get_or_create(
        operation_id=operation_id
    )
    if not created:
        return Response(receipt.result)

    # Serialize departures in shared groups before selecting a successor.
    memberships = GroupMember.objects.filter(id_user=user_id).values('group_id')
    list(Group.objects.select_for_update().filter(
        Q(id_user=user_id) | Q(pk__in=memberships)
    ).order_by('pk').values_list('pk', flat=True))

    response = _prepare_user_deletion(request, user_id)
    if response.status_code != 200 or response.data.get('dry_run'):
        transaction.set_rollback(True)
        return response
    receipt.result = {**response.data, 'operation_id': str(operation_id)}
    receipt.save(update_fields=['result'])
    return Response(receipt.result)


def _prepare_user_deletion(request, user_id):
    owned_groups = list(Group.objects.filter(id_user=user_id).order_by('id'))
    delete_orphaned_groups = (
        request.data.get('delete_orphaned_groups') is True
    )
    delete_all_owned_groups = (
        request.data.get('delete_all_owned_groups') is True
    )

    if delete_all_owned_groups:
        deleted_group_ids = [group.id for group in owned_groups]

        if request.data.get('dry_run') is True:
            return Response({
                'success': True,
                'transferred_groups': 0,
                'deleted_group_ids': deleted_group_ids,
                'dry_run': True
            })
        try:
            with transaction.atomic():
                Group.objects.filter(id_user=user_id).delete()
                GroupMember.objects.filter(id_user=user_id).delete()

            return Response({
                'success': True,
                'transferred_groups': 0,
                'deleted_group_ids': deleted_group_ids,
            })
        except Exception:
            return Response(
                {
                    'success': False,
                    'message': 'No se pudieron borrar los grupos de la cuenta.',
                },
                status=status.HTTP_500_INTERNAL_SERVER_ERROR
            )

    transfers = []
    groups_to_delete = []

    for group in owned_groups:
        successor = (
            GroupMember.objects
            .filter(group=group, permission__name='admin')
            .exclude(id_user=user_id)
            .order_by('id')
            .first()
        )
        needs_promotion = False

        if not successor:
            successor = (
                GroupMember.objects
                .filter(group=group)
                .exclude(id_user=user_id)
                .order_by('id')
                .first()
            )
            needs_promotion = True

        if not successor:
            if delete_orphaned_groups:
                groups_to_delete.append(group)
                continue

            return Response(
                {
                    'success': False,
                    'message': (
                        f'El grupo "{group.name}" no tiene otros miembros '
                        'a quienes transferirlo.'
                    ),
                },
                status=status.HTTP_409_CONFLICT
            )

        transfers.append((group, successor, needs_promotion))

    if request.data.get('dry_run') is True:
        return Response({
            'success': True,
            'transferred_groups': 0,
            'deleted_group_ids': [group.id for group in groups_to_delete],
            'dry_run': True
        })

    try:
        admin_permission = None
        if any(needs_promotion for _, _, needs_promotion in transfers):
            admin_permission = Permission.objects.get(name='admin')

        deleted_group_ids = [group.id for group in groups_to_delete]

        with transaction.atomic():
            for group in groups_to_delete:
                group.delete()

            for group, successor, needs_promotion in transfers:
                if needs_promotion:
                    successor.permission = admin_permission
                    successor.save(update_fields=['permission'])

                group.id_user = successor.id_user
                group.save(update_fields=['id_user'])

            GroupMember.objects.filter(id_user=user_id).delete()

        return Response({
            'success': True,
            'transferred_groups': len(transfers),
            'deleted_group_ids': deleted_group_ids,
        })
    except Exception:
        return Response(
            {
                'success': False,
                'message': 'No se pudieron preparar los grupos de la cuenta.',
            },
            status=status.HTTP_500_INTERNAL_SERVER_ERROR
        )


@api_view(['DELETE'])
@require_token
def remove_group_for_moderation(request, group_id):
    group = Group.objects.filter(id=group_id).first()

    if group:
        group.delete()

    return Response({
        'success': True,
        'message': 'Grupo retirado por moderación.',
    }, status=status.HTTP_200_OK)