import { API_URL } from '../config/api.config';
import { getToken } from './auth.storage';
import type { WalletRechargeStatus } from './wallet.service';
export type Operator = 'Orange Money' | 'Moov Money';
export type RechargeRequest = {requestId:string; amount:number; operator:Operator; phone?:string};
export type RechargeResult = {id:string; amount:number; operator:Operator; status:WalletRechargeStatus; mode:'test'|'live'; nextAction?:{type:string;url?:string}; providerStatus?:string};
async function call(path:string, body?:RechargeRequest):Promise<RechargeResult> {
 const token=await getToken(); if(!token) throw new Error('Reconnectez-vous.');
 const controller=new AbortController(); const timer=setTimeout(()=>controller.abort(),25000);
 try {
 const res=await fetch(`${API_URL.replace(/\/+$/,'')}/wallet/me/paysira/recharges${path}`,{method:body?'POST':'GET',headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/json'},body:body?JSON.stringify(body):undefined,signal:controller.signal});
 const data=await res.json().catch(()=>null);
 if(!res.ok) throw new Error(Array.isArray(data?.message)?data.message.join('\n'):typeof data?.message==='string'?data.message:'Recharge indisponible. Réessayez la même opération.');
 if(typeof data?.id!=='string'||!['PENDING','SUCCEEDED','FAILED','CANCELLED','TEST_CONFIRMED'].includes(data.status)) throw new Error('Réponse de recharge invalide.');
 return data;
 } finally {clearTimeout(timer);}
}
export const startRecharge=(body:RechargeRequest)=>call('',body);
export const checkRecharge=(id:string)=>call('/'+encodeURIComponent(id));
