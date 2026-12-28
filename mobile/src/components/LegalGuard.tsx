import { useEffect, useState, useCallback, useRef } from 'react';
import { AppState, Modal, ActivityIndicator, View, Text, TouchableOpacity, ScrollView, StyleSheet, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import RenderHTML from 'react-native-render-html';
import ProviderProfileReminder from './ProviderProfileReminder';
import { useAuth } from '../context/AuthContext';
import { getPendingLegalDocuments, acceptLegalDocuments, LEGAL_LABELS, type LegalDocument } from '../services/legal-documents.service';

export default function LegalGuard() {
  const { user, loading, logoutUser } = useAuth();
  const id = user?.role === 'ADMIN' ? undefined : user?.id;
  const [state, setState] = useState<{id: string; ready: boolean; docs: LegalDocument[]; error?: string} | null>(null);
  const [checked, setChecked] = useState<string[]>([]);
  const [opened, setOpened] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const generation = useRef(0);
  const { width } = useWindowDimensions();
  const reload = useCallback(async () => {
    if (!id) return;
    const seq = ++generation.current;
    setState(null); setChecked([]); setOpened(null);
    try {
      const result = await getPendingLegalDocuments();
      if (seq === generation.current) setState({id, ready: result.ready, docs: result.documents});
    } catch (e) {
      if (seq === generation.current) setState({id, ready: false, docs: [], error: e instanceof Error ? e.message : 'Vérification impossible.'});
    }
  }, [id]);
  useEffect(() => {
    if (!id) { ++generation.current; setState(null); return; }
    void reload();
    const sub = AppState.addEventListener('change', value => { if (value === 'active') void reload(); });
    return () => { ++generation.current; sub.remove(); };
  }, [id, reload]);
  const current = state?.id === id ? state : null;
  const visible = !loading && !!id && (!current || !current.ready || current.docs.length > 0);
  const doc = current?.docs.find(d => d.id === opened);
  async function submit() {
    if (busy || !current?.ready || !current.docs.length || !current.docs.every(d => checked.includes(d.id))) return;
    setBusy(true);
    try { await acceptLegalDocuments(current.docs.map(d => d.id)); await reload(); }
    catch { await reload(); }
    finally { setBusy(false); }
  }
  return <><Modal visible={visible} animationType="fade" onRequestClose={() => setOpened(null)}>
    <SafeAreaView style={styles.page}><ScrollView contentContainerStyle={styles.body}>
      <Text style={styles.title}>{doc ? doc.title : 'Mise à jour de nos conditions'}</Text>
      {doc ? <><Text style={styles.muted}>Version {doc.version}</Text><RenderHTML contentWidth={Math.max(1,width-40)} source={{html:doc.content}} ignoredDomTags={['script','iframe','object','embed','img','video','audio','style','form','link','input']} renderersProps={{a:{onPress:()=>{}}}}/><TouchableOpacity onPress={()=>setOpened(null)}><Text style={styles.link}>Retour aux documents</Text></TouchableOpacity></> : <>
      {!current ? <ActivityIndicator color="#2563EB"/> : !current.ready ? <><Text style={styles.muted}>{current.error || 'Les documents juridiques ne sont pas encore tous publiés.'}</Text><TouchableOpacity onPress={()=>void reload()}><Text style={styles.link}>Réessayer</Text></TouchableOpacity></> : <>
      <Text style={styles.muted}>Veuillez consulter et valider les documents suivants pour continuer.</Text>
      {current.docs.map(d => <View key={d.id} style={styles.card}><TouchableOpacity onPress={()=>setOpened(d.id)}><Text style={styles.link}>{LEGAL_LABELS[d.type]}</Text><Text style={styles.muted}>Version {d.version} · Consulter</Text></TouchableOpacity><TouchableOpacity disabled={busy} accessibilityRole="checkbox" accessibilityState={{checked:checked.includes(d.id)}} onPress={()=>setChecked(old=>old.includes(d.id)?old.filter(x=>x!==d.id):[...old,d.id])}><Text style={styles.check}>{checked.includes(d.id)?'☑':'☐'} {d.type==='PRIVACY_POLICY'?'J’en ai pris connaissance':'J’accepte ce document'}</Text></TouchableOpacity></View>)}
      <TouchableOpacity disabled={busy || !current.docs.every(d=>checked.includes(d.id))} style={[styles.button,(busy || !current.docs.every(d=>checked.includes(d.id))) && {opacity:.5}]} onPress={()=>void submit()}><Text style={styles.buttonText}>{busy?'Enregistrement...':'Accepter et continuer'}</Text></TouchableOpacity></>}
      <TouchableOpacity disabled={busy} onPress={()=>void logoutUser()}><Text style={styles.link}>Se déconnecter</Text></TouchableOpacity></>}
    </ScrollView></SafeAreaView>
  </Modal>
  <ProviderProfileReminder enabled={!loading && !!id && current?.ready === true && current.docs.length === 0} />
  </>;
}
const styles=StyleSheet.create({page:{flex:1,backgroundColor:'#F8FAFC'},body:{padding:20,gap:18},title:{fontSize:25,fontWeight:'900',color:'#0F172A'},muted:{color:'#64748B',lineHeight:22},card:{backgroundColor:'#fff',borderColor:'#E2E8F0',borderWidth:1,borderRadius:18,padding:16,gap:12},link:{color:'#2563EB',fontWeight:'700',paddingVertical:8},check:{color:'#334155',fontSize:15},button:{backgroundColor:'#2563EB',borderRadius:18,padding:16,alignItems:'center'},buttonText:{color:'#fff',fontWeight:'800'}});
