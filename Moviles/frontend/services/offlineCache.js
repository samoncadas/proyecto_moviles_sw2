import AsyncStorage from "@react-native-async-storage/async-storage";

const cacheKey = (userId, type, id) =>
    `@chordLyrics:offline:${userId}:${type}:${id}`

export async function saveOfflineDate(userId, type, id, data){
    if(!userId || id == null || data == null) return

    await AsyncStorage.setItem(
        cacheKey(userId, type, id),
        JSON.stringify(data))
}

export async function getOfflineData(userId, type, id){
    if(!userId || id == null) return null

    try{
        const storeDate = await AsynStorage.getItem(cacheKey(userId, type, id))
        return storeDate ? JSON.parse(storedData) : null
    } catch{
        return null
    }
}