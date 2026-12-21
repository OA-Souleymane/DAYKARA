import MissionPhoto from "../../components/MissionPhoto";
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { ArrowLeft, BriefcaseBusiness, ChevronRight, Clock, CircleCheck, Search, RefreshCw } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext';
import { getMyContactRequests, type ContactRequest } from '../../services/contact-request.service';
import { getMyMissions, type Mission } from '../../services/missions.service';
import { getPlatformSettings, calculateCommission } from '../../services/platform-settings.service';

type Status = 'WAITING' | 'ACTIVE' | 'DONE' | 'CLOSED' | 'DRAFT';
type Filter = 'ALL' | Status;
type Item = { kind: 'direct'; data: ContactRequest } | { kind: 'mission'; data: Mission };
const C = { navy:'#082354', blue:'#005BC4', bg:'#F8FAFC', white:'#FFFFFF', muted:'#64748B', border:'#E2E8F0', orange:'#B45309' };
const labels: Record<Status,string> = { WAITING:'En attente', ACTIVE:'En cours', DONE:'Terminée', CLOSED:'Clôturée', DRAFT:'Brouillon' };
const filters: {key:Filter;label:string}[] = [{key:'ALL',label:'Toutes'}, {key:'WAITING',label:'En attente'}, {key:'ACTIVE',label:'En cours'}, {key:'DONE',label:'Terminées'}, {key:'CLOSED',label:'Clôturées'}, {key:'DRAFT',label:'Brouillons'}];
function statusOf(item:Item):Status {
  const d=item.data;
  if(item.kind==='direct' && item.data.status==='ACCEPTED' && item.data.gemConsumed && item.data.commissionStatus==='NOT_SET') return 'DONE';
  switch(d.status){case 'PENDING':case 'PUBLISHED':return 'WAITING';case 'ACCEPTED':case 'IN_PROGRESS':return 'ACTIVE';case 'COMPLETED':return 'DONE';case 'DRAFT':return 'DRAFT';default:return 'CLOSED';}
}
function providerOf(item:Item){return item.kind==='direct' ? item.data.provider?.user.fullName : item.data.assignedProvider?.user?.fullName;}
const money=(n:number|null|undefined)=>n==null?'—':`${n.toLocaleString('fr-FR')} F CFA`;
const errorText=(e:unknown)=>e instanceof Error?e.message:'Impossible de charger les prestations.';
export default function MesPrestations(){
 const {user,isLoggedIn}=useAuth();
 const allowed=isLoggedIn && user?.role==='CLIENT';
 const owner=allowed?user?.id:undefined;
 const [items,setItems]=useState<Item[]>([]);
 const [loadedOwner,setLoadedOwner]=useState<string|undefined>();
 const [rate,setRate]=useState<number|null>(null);
 const [busy,setBusy]=useState(false);
 const [errors,setErrors]=useState<string[]>([]);
 const [tab,setTab]=useState<'direct'|'mission'>('direct');
 const [filter,setFilter]=useState<Filter>('ALL');
 const [query,setQuery]=useState('');
 const run=useRef(0);
 const abort=useRef<AbortController|null>(null);
 const load=useCallback(async()=>{
   if(!owner)return;
   const seq=++run.current; abort.current?.abort(); const controller=new AbortController();abort.current=controller;
   setBusy(true);setErrors([]);setRate(null);
   const current=()=>seq===run.current&&!controller.signal.aborted;
   const missions=async()=>{const rows:Mission[]=[];let page=1;while(current()){const result=await getMyMissions({page,limit:20});rows.push(...result.data);if(!result.meta.hasNextPage)break;page++;}return rows;};
   const [direct,publicMissions,settings]=await Promise.allSettled([getMyContactRequests(controller.signal),missions(),getPlatformSettings(controller.signal)]);
   if(!current())return;
   const next:Item[]=[];const issues:string[]=[];
   if(direct.status==='fulfilled')next.push(...direct.value.requests.map((data):Item=>({kind:'direct',data})));else issues.push('Demandes directes : '+errorText(direct.reason));
   if(publicMissions.status==='fulfilled')next.push(...publicMissions.value.map((data):Item=>({kind:'mission',data})));else issues.push('Missions publiées : '+errorText(publicMissions.reason));
   if(settings.status==='fulfilled')setRate(settings.value.commissionRate);else issues.push('Commission estimée indisponible.');
   setItems(next);setLoadedOwner(owner);setErrors(issues);setBusy(false);
 },[owner]);
 useFocusEffect(useCallback(()=>{void load();return()=>{++run.current;abort.current?.abort();};},[load]));
 const ownItems=loadedOwner===owner&&allowed?items:[];
 const counts=useMemo(()=>({waiting:ownItems.filter(x=>statusOf(x)==='WAITING').length,active:ownItems.filter(x=>statusOf(x)==='ACTIVE').length,done:ownItems.filter(x=>statusOf(x)==='DONE').length}),[ownItems]);
 const visible=useMemo(()=>ownItems.filter(x=>x.kind===tab&&(filter==='ALL'||statusOf(x)===filter)&&`${x.data.title} ${providerOf(x)??''}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>Date.parse(b.data.createdAt)-Date.parse(a.data.createdAt)),[ownItems,tab,filter,query]);
 function renderItem({item}:{item:Item}){
   const d=item.data;const status=statusOf(item);const base=d.serviceAmount??d.budget;let fee=d.commissionAmount;let total=d.clientTotalAmount;let estimated=false;
   if(status==='WAITING'&&fee==null&&rate!==null&&base!=null){try{fee=calculateCommission(base,rate);total=base+fee;estimated=true;}catch{}}
   const color=status==='ACTIVE'?C.blue:status==='DONE'?'#15803D':status==='WAITING'?C.orange:C.muted;
   const label=d.status==='REJECTED'?'Refusée':d.status==='CANCELLED'?'Annulée':labels[status];
   return <Pressable style={s.card} onPress={()=>router.push({pathname:'/mes-prestations/[id]',params:{id:d.id,type:item.kind}} as never)}>
    <View style={s.row}><View style={s.icon}><BriefcaseBusiness size={21} color={C.blue}/></View><View style={s.flex}><Text style={s.cardTitle}>{d.title}</Text><Text style={s.muted}>{providerOf(item)??'Prestataire non attribué'}</Text></View><ChevronRight size={19} color={C.muted}/></View>
    {item.kind==='mission'&&<MissionPhoto imageUrl={item.data.imageUrl} />}
    <Text style={[s.status,{color}]}>{label}</Text>
    {d.cancellationStatus==='PENDING'&&<Text style={s.warning}>Annulation en attente de validation</Text>}
    <View style={s.line}/><View style={s.row}><Text style={s.muted}>Prestation</Text><Text style={s.amount}>{money(base)}</Text></View>
    <View style={s.row}><Text style={s.muted}>Commission{estimated?' estimée':''}</Text><Text style={s.amount}>{money(fee)}</Text></View>
    <View style={s.row}><Text style={s.cardTitle}>{estimated?'Total estimé':'Total de la prestation'}</Text><Text style={s.total}>{money(total)}</Text></View>
    {estimated&&<Text style={s.small}>Montant définitif fixé à l’acceptation, selon les paramètres et l’essai gratuit.</Text>}
    <Text style={s.details}>Voir les détails</Text>
   </Pressable>;
 }
 return <SafeAreaView style={s.screen} edges={['top','bottom']}><View style={s.header}><Pressable accessibilityLabel="Retour" onPress={()=>router.back()} style={s.touch}><ArrowLeft color={C.navy} size={23}/></Pressable><View style={s.flex}><Text style={s.heading}>Mes prestations</Text><Text style={s.muted}>Suivez vos demandes et missions</Text></View>{allowed&&<Pressable accessibilityLabel="Actualiser" onPress={()=>void load()} style={s.touch}><RefreshCw color={C.blue} size={20}/></Pressable>}</View>
 {!allowed?<View style={s.empty}><Text style={s.cardTitle}>Espace réservé aux clients connectés.</Text></View>:<FlatList data={visible} keyExtractor={x=>`${x.kind}:${x.data.id}`} renderItem={renderItem} contentContainerStyle={s.content} refreshControl={<RefreshControl refreshing={busy} onRefresh={()=>void load()} tintColor={C.blue}/>} ListHeaderComponent={<View style={s.headerContent}>
 <View style={s.stats}>{[{label:'En attente',value:counts.waiting,Icon:Clock,color:C.orange,key:'WAITING'},{label:'En cours',value:counts.active,Icon:BriefcaseBusiness,color:C.blue,key:'ACTIVE'},{label:'Terminées',value:counts.done,Icon:CircleCheck,color:'#15803D',key:'DONE'}].map(({label,value,Icon,color,key})=><Pressable key={key} style={s.stat} onPress={()=>setFilter(key as Filter)}><Icon size={19} color={color}/><Text style={[s.number,{color}]}>{loadedOwner===owner?value:'—'}</Text><Text style={s.small}>{label}</Text></Pressable>)}</View>
 <View style={s.tabs}>{(['direct','mission'] as const).map(t=><Pressable key={t} onPress={()=>{setTab(t);setFilter('ALL');}} style={[s.tab,tab===t&&s.selected]}><Text style={[s.tabText,tab===t&&s.selectedText]}>{t==='direct'?'Demandes directes':'Missions publiées'}</Text></Pressable>)}</View>
 <View style={s.search}><Search size={18} color={C.muted}/><TextInput value={query} onChangeText={setQuery} placeholder="Rechercher une prestation" placeholderTextColor={C.muted} style={s.flex} /></View>
 <View style={s.filters}>{filters.map(f=><Pressable key={f.key} onPress={()=>setFilter(f.key)} style={[s.chip,filter===f.key&&s.selected]}><Text style={[s.small,filter===f.key&&s.selectedText]}>{f.label}</Text></Pressable>)}</View>
 {errors.map(e=><Text key={e} style={s.warning}>{e}</Text>)}
 </View>} ListEmptyComponent={<View style={s.empty}>{busy?<ActivityIndicator color={C.blue}/>:<Text style={s.muted}>{errors.length?'Aucun résultat chargé. Actualisez pour réessayer.':'Aucune prestation dans cette catégorie.'}</Text>}</View>}/>}</SafeAreaView>;
}
const s=StyleSheet.create({screen:{flex:1,backgroundColor:C.bg},header:{flexDirection:'row',alignItems:'center',padding:14,gap:10,backgroundColor:C.white,borderBottomWidth:1,borderBottomColor:C.border},touch:{padding:8},flex:{flex:1},heading:{fontSize:20,fontWeight:'700',color:C.navy},muted:{fontSize:12,color:C.muted},content:{padding:14,paddingBottom:24},headerContent:{gap:12,marginBottom:12},stats:{flexDirection:'row',gap:8},stat:{flex:1,alignItems:'center',gap:5,padding:12,borderRadius:14,backgroundColor:C.white,borderWidth:1,borderColor:C.border},number:{fontSize:23,fontWeight:'700'},small:{fontSize:11,color:C.muted},tabs:{flexDirection:'row',gap:6,backgroundColor:'#EAF3FC',padding:4,borderRadius:12},tab:{flex:1,paddingVertical:11,alignItems:'center',borderRadius:9},tabText:{fontSize:12,fontWeight:'600',color:C.navy},selected:{backgroundColor:C.navy},selectedText:{color:C.white},search:{flexDirection:'row',alignItems:'center',gap:9,paddingHorizontal:12,minHeight:44,backgroundColor:C.white,borderRadius:12,borderWidth:1,borderColor:C.border},filters:{flexDirection:'row',flexWrap:'wrap',gap:6},chip:{paddingHorizontal:11,paddingVertical:8,borderRadius:20,backgroundColor:C.white,borderWidth:1,borderColor:C.border},card:{backgroundColor:C.white,borderRadius:15,padding:14,gap:9,marginBottom:10,borderWidth:1,borderColor:C.border},row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},icon:{backgroundColor:'#EAF3FC',padding:11,borderRadius:12},cardTitle:{fontSize:14,fontWeight:'700',color:C.navy,flexShrink:1},status:{fontSize:12,fontWeight:'700'},warning:{fontSize:12,color:C.orange,backgroundColor:'#FFFBEB',padding:9,borderRadius:8},line:{height:1,backgroundColor:C.border},amount:{fontSize:13,color:C.navy},total:{fontSize:16,fontWeight:'700',color:C.blue,flexShrink:1},details:{textAlign:'center',color:C.blue,fontWeight:'600',fontSize:13,padding:10,borderWidth:1,borderColor:C.border,borderRadius:9},empty:{padding:30,alignItems:'center'}});
