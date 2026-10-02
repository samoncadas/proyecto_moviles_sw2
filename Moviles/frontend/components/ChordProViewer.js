import { View, Text } from 'react-native'

function parseLine(line) {
    const parts = []
    const firstChordIndex = line.indexOf('[')

    if (firstChordIndex > 0) {
        parts.push({ chord: null, text: line.slice(0, firstChordIndex) })
    }

    const regex = /\[([^\]]+)\]([^\[]*)/g
    let match
    while ((match = regex.exec(line)) !== null) {
        parts.push({ chord: match[1], text: match[2] })
    }

    return parts
}

function ChordLine({ line, fontScale }) {
    if (!line.includes('[')) {
        return (
            <View style={{ marginBottom: 4 }}>
                <Text style={{ fontFamily: 'monospace', fontSize: 15 * fontScale, color: '#1F2937' }}>
                    {line || ' '}
                </Text>
            </View>
        )
    }

    const parts = parseLine(line)

    return (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', marginBottom: 8 }}>
            {parts.map((part, i) => (
                <View key={i} style={{ alignItems: 'flex-start', marginRight: 1 }}>
                    <Text
                        style={{
                            fontFamily: 'monospace',
                            fontSize: 12 * fontScale,
                            fontWeight: 'bold',
                            color: '#534AB7',
                            minHeight: 16,
                        }}
                    >
                        {part.chord || ''}
                    </Text>
                    <Text style={{ fontFamily: 'monospace', fontSize: 15 * fontScale, color: '#1F2937' }}>
                        {part.text || ' '}
                    </Text>
                </View>
            ))}
        </View>
    )
}

export default function ChordProViewer({ lyrics, fontScale = 1 }) {
    if (!lyrics) return null

    return (
        <View>
            {lyrics.split('\n').map((line, i) => (
                <ChordLine key={i} line={line} fontScale={fontScale} />
            ))}
        </View>
    )
}
