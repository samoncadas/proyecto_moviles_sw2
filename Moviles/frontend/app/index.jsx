import { useEffect } from "react";
import { useRouter } from "expo-router";
import { View, ActivityIndicator } from "react-native";
import {useAuth} from '../store/authStore'

export default function Index(){
    const {user, loading} = useAuth()
    const router = useRouter()

    useEffect(() => {
        if (!loading){
            if(user){
                router.replace('/tabs')
            } else{
                router.replace('(auth)/login')
            }
        }
    }, [user, loading])

    return  (
        <View className = "flex-1 items-center justify-center bg-white">
            <ActivityIndicator size = "large" color = "#534AB7"/>
        </View>
    )
}