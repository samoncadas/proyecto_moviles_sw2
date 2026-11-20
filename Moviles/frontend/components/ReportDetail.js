import { useEffect, useState } from 'react'
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native'
import { getReportDetail, getReportSong } from '../services/moderation'
import { useTheme } from '../store/themeStore'
import { reportReasons, reportTypes } from '../views/private/ReportForm'

function Evidence({ item, onSong }) {
    const [expanded, setExpanded] = useState(null)
    const { colors } = useTheme()
    const body = { color: colors.text, fontFamily: 'SpaceGrotesk', lineHeight: 22 }
    return <View style={{ gap: 8 }}>
        <Text selectable style={[body, { fontFamily: 'SpaceGroteskBold' }]}>{reportTypes[item.type]} · {item.name}</Text>
        {item.type === 'song' && <>
            <Text style={body}>Publicada por {item.publisher?.name || 'cuenta desvinculada'}</Text>
            {!!item.lyric && <Text selectable style={body}>{item.lyric}</Text>}
            {item.sections?.map((s, i) => <Text selectable key={i} style={body}>{[s.title, s.lyric].filter(Boolean).join('\n')}</Text>)}
        </>}
        {item.type === 'group' && Array.isArray(item.collections) && <>
            <Text style={body}>Colecciones del grupo ({item.collections.length})</Text>
            {item.collections.length === 0 && <Text style={body}>Este grupo no tiene colecciones.</Text>}
            {item.collections.map(c => <View key={c.id}>
                <TouchableOpacity accessibilityRole="button" accessibilityState={{ expanded: expanded === c.id }}
                    onPress={() => setExpanded(expanded === c.id ? null : c.id)}>
                    <Text style={{ color: colors.primary, paddingVertical: 8 }}>{c.name} · {c.songs.length} canciones {expanded === c.id ? '▴' : '▾'}</Text>
                </TouchableOpacity>
                {expanded === c.id && <Evidence item={c} onSong={onSong} />}
            </View>)}
        </>}
        {item.type === 'group' && !Array.isArray(item.collections) && !item.source &&
            <Text style={body}>Solo se registró el nombre de este grupo.</Text>}
        {item.type === 'collection' && (item.songs?.length ? item.songs.map((s,i) =>
            <TouchableOpacity key={i} onPress={() => onSong(s.id)} accessibilityRole="button">
                <Text style={{ color: colors.primary, paddingVertical: 6 }}>{s.name} ›</Text>
            </TouchableOpacity>) : <Text style={body}>Colección vacía</Text>)}
        {item.type === 'invitation' && <Text style={body}>{item.sender} envió la invitación con rol {{admin:'Administrador',editor:'Editor',reader:'Lector'}[item.role]}.</Text>}
        {item.source && <><Text style={body}>Contexto de la denuncia</Text><Evidence item={item.source} onSong={onSong}/></>}
    </View>
}

export default function ReportDetail({ report, back }) {
    const { colors } = useTheme()
    const [data, setData] = useState(null)
    const [error, setError] = useState(false)
    const [retry, setRetry] = useState(0)
    const [version, setVersion] = useState('current')
    const [songId, setSongId] = useState(null)
    const [song, setSong] = useState(null)
    useEffect(() => {
        let active = true
        setError(false)
        setData(null)
        getReportDetail(report.id).then(result => {
            if (active) { setData(result); setVersion(result.current || !result.snapshot ? 'current' : 'snapshot') }
        }).catch(() => { if (active) setError(true) })
        return () => { active = false }
    }, [report.id, retry])
    useEffect(() => {
        if (!songId) return
        let active = true
        setSong(null)
        getReportSong(report.id, songId).then(result => { if (active) setSong(result) }).catch(() => { if (active) setSong(false) })
        return () => { active = false }
    }, [report.id, songId])
    const button = (label, press) => <TouchableOpacity accessibilityRole="button" onPress={press}>
        <Text style={{ color: colors.primary, paddingVertical: 8 }}>{label}</Text></TouchableOpacity>
    const body = { color: colors.text }
    return <ScrollView contentContainerStyle={{ gap: 10 }}>
        {button(songId ? '‹ Volver al detalle' : '‹ Volver a denuncias', songId ? () => setSongId(null) : back)}
        {songId ? <>
            <Text style={body}>Canción actual</Text>
            {song === null ? <ActivityIndicator/> : song === false ? <Text style={body}>No se pudo abrir la canción.</Text> :
                <Evidence item={song} onSong={setSongId}/>}
        </> : <>
            <Text style={body}>{reportTypes[report.target_type]} · {reportReasons[report.reason] || report.reason}</Text>
            {!!report.details && <Text selectable style={body}>Comentario de quien denuncia: {report.details}</Text>}
            {error ? button('No se pudo cargar. Reintentar', () => setRetry(n => n+1)) : !data ? <ActivityIndicator/> : <>
                {!data.current && data.snapshot && <Text style={body}>{data.availability === 'error' ? 'No se pudo cargar el contenido actual.' : 'El contenido actual ya no está disponible.'}</Text>}
                {!data.snapshot && <Text style={body}>Esta denuncia no tiene una copia guardada.</Text>}
                <Text style={{ color: colors.text, fontFamily: 'SpaceGroteskBold' }}>{version === 'snapshot' ? 'Al recibir la denuncia' : 'Contenido actual'}</Text>
                {data[version] ? <Evidence item={data[version]} onSong={setSongId}/> :
                    <Text style={body}>{data.availability === 'error' ? 'No se pudo consultar el servicio.' : 'El contenido ya no está disponible para esta consulta.'}</Text>}
                {version === 'current' && data.current && data.snapshot?.source && !data.current.source &&
                    <Text style={body}>El contexto original ya no está disponible en la consulta actual.</Text>}
                {data.snapshot && data.current && data.changed && button(version === 'snapshot' ? 'Ver contenido actual' : 'Ver copia guardada', () => setVersion(version === 'snapshot' ? 'current' : 'snapshot'))}
                {data.availability === 'error' && button('Reintentar consulta', () => setRetry(n => n+1))}
            </>}
        </>}
    </ScrollView>
}
