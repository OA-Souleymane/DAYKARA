import { router } from 'expo-router';
import { ScrollView, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LEGAL_TYPES, LEGAL_LABELS } from '../../services/legal-documents.service';
export default function LegalIndex() { return <SafeAreaView style={{flex:1,backgroundColor:'#F8FAFC'}}><ScrollView contentContainerStyle={{padding:22,gap:16}}><TouchableOpacity onPress={() => router.back()}><Text style={{color:'#2563EB'}}>Retour</Text></TouchableOpacity><Text style={{fontSize:24,fontWeight:'800',color:'#0F172A'}}>Documents juridiques</Text>{LEGAL_TYPES.map(type => <TouchableOpacity key={type} style={{padding:18,backgroundColor:'#fff',borderRadius:18,borderWidth:1,borderColor:'#E2E8F0'}} onPress={() => router.push({pathname:'/documents-juridiques/[type]',params:{type}})}><Text style={{color:'#0F172A',fontWeight:'700'}}>{LEGAL_LABELS[type]}</Text></TouchableOpacity>)}</ScrollView></SafeAreaView>; }
