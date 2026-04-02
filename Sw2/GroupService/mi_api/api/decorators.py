from functools import wraps
from rest_framework.response import Response
from django.conf import settings

def require_token(view_func):
    @wraps(view_func)
    def wrapper(request, *args, **kwargs):
        token = request.headers.get('Authorization')

        if token != f"{settings.SERVICE_TOKEN}":
            return Response({
                'success': False,
                'message': 'No autorizado'
            }, status=401)

        return view_func(request, *args, **kwargs)

    return wrapper