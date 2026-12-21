import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Store, Truck, Tags, PackageSearch, FileText, Receipt, Users, Wallet, CalendarDays, Package, Calculator, Ruler, NotebookPen, ScanLine, QrCode, ListChecks, Construction, PlugZap, PaintRoller, Hammer, Car, Tractor, Search, X } from 'lucide-react-native';

const sections = [
  { title: 'Achats et équipements', items: [
    { name: 'Boutiques', icon: Store, color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Location', icon: Truck, color: '#EA580C', bg: '#FFEDD5' },
    { name: 'Bons plans', icon: Tags, color: '#DB2777', bg: '#FCE7F3' },
    { name: 'Fournisseurs', icon: PackageSearch, color: '#059669', bg: '#D1FAE5' },
  ] },
  { title: 'Gestion professionnelle', items: [
    { name: 'Devis', icon: FileText, color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Factures', icon: Receipt, color: '#059669', bg: '#D1FAE5' },
    { name: 'Clients', icon: Users, color: '#7C3AED', bg: '#EDE9FE' },
    { name: 'Finances', icon: Wallet, color: '#EA580C', bg: '#FFEDD5' },
    { name: 'Agenda', icon: CalendarDays, color: '#DB2777', bg: '#FCE7F3' },
    { name: 'Stock', icon: Package, color: '#0891B2', bg: '#CFFAFE' },
  ] },
  { title: 'Outils pratiques', items: [
    { name: 'Calculatrice', icon: Calculator, color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Conversion', icon: Ruler, color: '#0D9488', bg: '#CCFBF1' },
    { name: 'Notes', icon: NotebookPen, color: '#CA8A04', bg: '#FEF9C3' },
    { name: 'Scanner', icon: ScanLine, color: '#475569', bg: '#E2E8F0' },
    { name: 'Code QR', icon: QrCode, color: '#7C3AED', bg: '#EDE9FE' },
    { name: 'Tâches', icon: ListChecks, color: '#059669', bg: '#D1FAE5' },
  ] },
  { title: 'Calculs par métier', items: [
    { name: 'Bâtiment', icon: Construction, color: '#EA580C', bg: '#FFEDD5' },
    { name: 'Électricité', icon: PlugZap, color: '#CA8A04', bg: '#FEF9C3' },
    { name: 'Peinture', icon: PaintRoller, color: '#DB2777', bg: '#FCE7F3' },
    { name: 'Menuiserie', icon: Hammer, color: '#92400E', bg: '#FEF3C7' },
    { name: 'Transport', icon: Car, color: '#2563EB', bg: '#DBEAFE' },
    { name: 'Agriculture', icon: Tractor, color: '#16A34A', bg: '#DCFCE7' },
  ] },
];
const normalize = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export default function OutilsScreen() {
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [a, setA] = useState('');
  const [b, setB] = useState('');
  const [op, setOp] = useState('+');
  const [unit, setUnit] = useState('km → m');
  const factors: Record<string, number> = {'km → m':1000,'m → cm':100,'kg → g':1000,'L → mL':1000,'ha → m²':10000,'m² → cm²':10000};
  const number = (s:string) => s.trim() ? Number(s.replace(',', '.')) : NaN;
  const x = number(a), y = number(b);
  const result = selected === 'Conversion' ? x * factors[unit] : op === '+' ? x+y : op === '-' ? x-y : op === '×' ? x*y : y === 0 ? NaN : x/y;
  const visible = sections.map(s => ({...s, items:s.items.filter(i => normalize(i.name+' '+s.title).includes(normalize(query)))})).filter(s=>s.items.length);
  const open = (name:string) => {setA('');setB('');setOp('+');setSelected(name);};
  return <View style={styles.root}>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
      <View style={styles.search}><Search size={21} color="#64748B"/><TextInput style={styles.input} value={query} onChangeText={setQuery} placeholder="Rechercher un outil..." placeholderTextColor="#94A3B8" />{query ? <TouchableOpacity onPress={()=>setQuery('')} accessibilityLabel="Effacer"><X size={20} color="#64748B"/></TouchableOpacity>:null}</View>
      {visible.map(s=><View key={s.title} style={styles.section}><Text style={styles.heading}>{s.title}</Text><View style={styles.grid}>{s.items.map(item=>{const Icon=item.icon;return <TouchableOpacity key={item.name} style={styles.tile} activeOpacity={0.75} onPress={()=>open(item.name)}><View style={[styles.icon,{backgroundColor:item.bg}]}><Icon size={25} color={item.color}/></View><Text style={styles.label}>{item.name}</Text></TouchableOpacity>;})}</View></View>)}
      {!visible.length && <Text style={styles.empty}>Aucun outil trouvé.</Text>}
    </ScrollView>
    <Modal visible={selected!==null} transparent animationType="fade" onRequestClose={()=>setSelected(null)}><View style={styles.overlay}><Pressable style={styles.backdrop} onPress={()=>setSelected(null)}/><View style={styles.dialog}><View style={styles.dialogHeader}><Text style={styles.heading}>{selected}</Text><TouchableOpacity onPress={()=>setSelected(null)} accessibilityLabel="Fermer"><X color="#082354" size={24}/></TouchableOpacity></View>
      {selected==='Calculatrice'||selected==='Conversion'? <>
        <TextInput style={styles.field} value={a} onChangeText={setA} keyboardType="decimal-pad" placeholder="Valeur" />
        <View style={styles.grid}>{(selected==='Conversion'?Object.keys(factors):['+','-','×','÷']).map(v=><TouchableOpacity key={v} style={[styles.choice,(selected==='Conversion'?unit:op)===v&&styles.active]} onPress={()=>selected==='Conversion'?setUnit(v):setOp(v)}><Text style={styles.label}>{v}</Text></TouchableOpacity>)}</View>
        {selected==='Calculatrice'&&<TextInput style={styles.field} value={b} onChangeText={setB} keyboardType="decimal-pad" placeholder="Deuxième valeur"/>}
        <Text selectable style={styles.result}>{Number.isFinite(result)?result.toLocaleString('fr-FR',{maximumFractionDigits:10}):'—'}</Text>
      </>:<Text style={styles.empty}>Cette fonctionnalité est en cours de développement.</Text>}
      <TouchableOpacity style={styles.button} onPress={()=>setSelected(null)}><Text style={styles.buttonText}>Fermer</Text></TouchableOpacity>
    </View></View></Modal>
  </View>;
}
const styles=StyleSheet.create({
 root:{flex:1,backgroundColor:'#F8FAFC'},content:{padding:14,paddingBottom:24,gap:20},search:{flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:14,minHeight:54,backgroundColor:'#fff',borderWidth:1,borderColor:'#E2E8F0',borderRadius:15},input:{flex:1,minWidth:0,fontSize:16,color:'#082354'},section:{gap:10},heading:{fontSize:17,fontWeight:'800',color:'#082354',flexShrink:1},grid:{flexDirection:'row',flexWrap:'wrap',gap:8},tile:{width:'31.5%',flexGrow:0,minHeight:96,backgroundColor:'#fff',borderWidth:1,borderColor:'#E8EDF4',borderRadius:14,alignItems:'center',justifyContent:'center',padding:7,gap:7},icon:{width:46,height:46,borderRadius:13,alignItems:'center',justifyContent:'center'},label:{fontSize:12,fontWeight:'700',color:'#082354',textAlign:'center'},empty:{fontSize:14,color:'#64748B',textAlign:'center',paddingVertical:14},overlay:{flex:1,justifyContent:'center',alignItems:'center',padding:20,backgroundColor:'rgba(8,35,84,0.45)'},backdrop:{position:'absolute',top:0,bottom:0,left:0,right:0},dialog:{width:'100%',maxWidth:420,backgroundColor:'#fff',borderRadius:22,padding:20,gap:14},dialogHeader:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:10},field:{borderWidth:1,borderColor:'#E2E8F0',borderRadius:12,padding:12,fontSize:17,color:'#082354'},choice:{padding:10,borderRadius:10,backgroundColor:'#F1F5F9'},active:{backgroundColor:'#DBEAFE'},result:{fontSize:25,fontWeight:'800',color:'#005BC4',textAlign:'center'},button:{backgroundColor:'#005BC4',borderRadius:12,padding:13,alignItems:'center'},buttonText:{color:'#fff',fontWeight:'700'}
});
