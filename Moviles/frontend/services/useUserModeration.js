import { useFeedback } from '../store/feedbackStore'
import { useAuth } from '../store/authStore'
import { blockUser, submitReport } from './moderation'
import { forgetSong } from './songCache'
import { getOfflineList } from './offlineCache'

export function useUserModeration() {
    const { showAlert, showToast } = useFeedback()
    const { user } = useAuth()

    function report(accountId, label) {
        async function send(reason) {
            try {
                await submitReport({ targetType: 'user', targetId: accountId, reason })
                showToast('Denuncia enviada', 'La revisaremos lo antes posible.')
            } catch { showAlert('Error', 'No se pudo enviar la denuncia.') }
        }
        showAlert('Denunciar usuario', '¿Por qué quieres denunciar a ' + label + '?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Acoso', onPress: () => send('harassment') },
            { text: 'Otro motivo', onPress: () => send('other') },
        ])
    }

    function block(accountId, label, onBlocked) {
        showAlert('Bloquear usuario', '¿Quieres bloquear a ' + label + '?', [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Bloquear', style: 'destructive', onPress: async () => {
                try { await blockUser(accountId) }
                catch { showAlert('Error', 'No se pudo bloquear al usuario.'); return }

                try {
                    const [songs, summaries, collections] = await Promise.all(
                        ['song', 'song-summary', 'collection'].map(type => getOfflineList(user.id, type))
                    )
                    const ids = new Set([...songs, ...summaries, ...collections.flatMap(c => c.songs || [])]
                        .filter(song => String(song?.id_user) === String(accountId)).map(song => song.id))
                    await Promise.all([...ids].map(id => forgetSong(user.id, id)))
                    showToast('Usuario bloqueado', 'Puedes desbloquearlo desde tu perfil.')
                } catch { showAlert('Usuario bloqueado', 'No se pudo actualizar la copia sin conexión.') }
                onBlocked?.()
            } },
        ])
    }
    return { report, block }
}
