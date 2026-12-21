import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RenderHTML from 'react-native-render-html';
import { getLegalDocument, LEGAL_TYPES, type LegalType, type LegalDocument } from '../../services/legal-documents.service';
export default function LegalDetail() {
 const {type} = useLocalSearchParams<{type:string}>(); const {width} = useWindowDimensions(); const [doc,setDoc]=useState<LegalDocument|null>(null); const [error,setError]=useState(''); const [retry,setRetry]=useState(0);
 useEffect(()=>{let active=true;setDoc(null);setError('');if(!LEGAL_TYPES.includes(type as LegalType)){setError('Document inconnu.');return;}getLegalDocument(type as LegalType).then(d=>{if(active)setDoc(d);}).catch(e=>{if(active)setError(e instanceof Error?e.message:'Document indisponible.');});return()=>{active=false;};},[type,retry]);
 return <SafeAreaView style={{flex:1,backgroundColor:'#fff'}}><ScrollView contentContainerStyle={{padding:20,gap:12}}><TouchableOpacity onPress={()=>router.back()}><Text style={{color:'#2563EB',fontWeight:'700'}}>Retour</Text></TouchableOpacity>{error?<><Text>{error}</Text><TouchableOpacity onPress={()=>setRetry(n=>n+1)}><Text style={{color:'#2563EB'}}>Réessayer</Text></TouchableOpacity></>:doc?<><Text style={{fontSize:22,fontWeight:'800'}}>{doc.title}</Text><Text style={{color:'#64748B'}}>Version {doc.version}</Text><RenderHTML contentWidth={Math.max(1,width-40)} source={{html:doc.content}} ignoredDomTags={['script','iframe','object','embed','img','video','audio','style','form','link','input']} renderersProps={{a:{onPress:()=>{}}}} /></>:<ActivityIndicator color="#2563EB"/>}</ScrollView></SafeAreaView>;
}
