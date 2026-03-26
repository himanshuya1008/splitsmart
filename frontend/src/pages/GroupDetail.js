import React, { useState, useEffect, useCallback } from 'react';
import { getGroupMembers,getExpenses,addExpense,deleteExpense,getSettlements,getFriends,addGroupMember,removeGroupMember,createOrder,verifyPayment,markPaid,getPayments } from '../utils/api';
import { useAuth } from '../context/AuthContext';

const CATEGORIES = ['General','Food','Transport','Accommodation','Entertainment','Shopping','Other'];
const CAT_ICONS  = { General:'🧾',Food:'🍕',Transport:'🚗',Accommodation:'🏠',Entertainment:'🎉',Shopping:'🛒',Other:'📦' };

function Avatar({ name='?', color='#19c37d', size=32 }) {
  return (
    <div style={{ width:size,height:size,borderRadius:'50%',background:color,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:Math.floor(size*0.4),color:'#0a0a0a',flexShrink:0 }}>
      {name[0].toUpperCase()}
    </div>
  );
}

function Toast({ msg, type }) {
  if (!msg) return null;
  const colors = { success:'#19c37d', error:'var(--danger)', info:'var(--text2)' };
  return (
    <div style={{ position:'fixed',bottom:'24px',right:'24px',zIndex:9999,background:'var(--surface)',border:`1px solid var(--border)`,borderLeft:`3px solid ${colors[type]||colors.info}`,borderRadius:'var(--radius)',padding:'12px 18px',fontSize:'13px',fontWeight:500,boxShadow:'var(--shadow-lg)',animation:'fadeUp 0.25s ease',maxWidth:'320px',color:'var(--text)' }}>
      {msg}
    </div>
  );
}

export default function GroupDetail({ group, onBack }) {
  const { user } = useAuth();
  const [tab,         setTab]         = useState('expenses');
  const [members,     setMembers]     = useState([]);
  const [expenses,    setExpenses]    = useState([]);
  const [settlements, setSettlements] = useState(null);
  const [payments,    setPayments]    = useState([]);
  const [friends,     setFriends]     = useState([]);
  const [toast,       setToast]       = useState({msg:'',type:''});
  const [paymentModal, setPaymentModal] = useState({ open:false, settlement:null, showQr:false });
  const [busy,        setBusy]        = useState({});

  // Form
  const [desc,         setDesc]         = useState('');
  const [amount,       setAmount]       = useState('');
  const [paidBy,       setPaidBy]       = useState('');
  const [splitType,    setSplitType]    = useState('equal');
  const [splitAmong,   setSplitAmong]   = useState([]);
  const [customSplits, setCustomSplits] = useState({});
  const [category,     setCategory]     = useState('General');
  const [saving,       setSaving]       = useState(false);

  const toast_ = useCallback((msg, type='success') => {
    setToast({msg,type});
    setTimeout(()=>setToast({msg:'',type:''}),3000);
  },[]);

  const loadMembers = useCallback(async () => {
    const r = await getGroupMembers(group.id);
    const m = Array.isArray(r.data)?r.data:[];
    setMembers(m); return m;
  },[group.id]);

  const loadExpenses    = useCallback(async()=>{ const r=await getExpenses(group.id);    setExpenses(Array.isArray(r.data)?r.data:[]); },[group.id]);
  const loadSettlements = useCallback(async()=>{ const r=await getSettlements(group.id); setSettlements(r.data||null); },[group.id]);
  const loadPayments    = useCallback(async()=>{ const r=await getPayments(group.id);    setPayments(Array.isArray(r.data)?r.data:[]); },[group.id]);

  const loadFriends = useCallback(async(currentMembers)=>{
    const r   = await getFriends();
    const all = Array.isArray(r.data)?r.data:[];
    const ids = new Set((currentMembers||members).map(m=>m.id));
    setFriends(all.filter(f=>!ids.has(f.id)));
  },[members]);

  useEffect(()=>{
    (async()=>{
      const m = await loadMembers();
      await loadExpenses();
      if (!paidBy) setPaidBy(user.id);
      setSplitAmong(m.map(x=>x.id));
      await loadFriends(m);
    })();
  },[group.id]);

  useEffect(()=>{ if(tab==='settle'){ loadSettlements(); loadPayments(); } if(tab==='members') loadFriends(); },[tab]);
  useEffect(()=>{ setSplitAmong(members.map(m=>m.id)); },[members]);

  // ── Actions ──────────────────────────────────────────────────────────────
  async function handleAddExpense() {
    if (!desc.trim()||!amount||parseFloat(amount)<=0||!paidBy||!splitAmong.length) { toast_('Fill in all required fields','error'); return; }
    const total = parseFloat(amount);
    let splits;
    if (splitType==='equal') {
      const share = Math.round(total/splitAmong.length*100)/100;
      splits = splitAmong.map(userId=>({userId,share}));
    } else {
      const sum = splitAmong.reduce((a,id)=>a+(parseFloat(customSplits[id])||0),0);
      if (Math.abs(sum-total)>0.02) { toast_(`Split total ₹${sum.toFixed(2)} doesn't match ₹${total.toFixed(2)}`,'error'); return; }
      splits = splitAmong.map(userId=>({userId,share:parseFloat(customSplits[userId])||0}));
    }
    setSaving(true);
    try {
      const res = await addExpense(group.id,{description:desc.trim(),amount:total,paidBy,splitAmong:splits,category});
      setExpenses(prev=>[res.data,...prev]);
      setDesc(''); setAmount(''); setCategory('General');
      toast_('Expense added');
      setTab('expenses');
    } catch(e) { toast_(e.response?.data?.error||'Failed to add expense','error'); }
    finally { setSaving(false); }
  }

  async function handleDeleteExpense(id) {
    if (!window.confirm('Delete this expense?')) return;
    setBusy(b=>({...b,[id]:true}));
    try { await deleteExpense(id); setExpenses(p=>p.filter(e=>e.id!==id)); toast_('Expense deleted'); if(tab==='settle') loadSettlements(); }
    catch { toast_('Failed to delete','error'); }
    finally { setBusy(b=>({...b,[id]:false})); }
  }

  async function handleAddFriend(fId, fName) {
    setBusy(b=>({...b,[fId]:true}));
    try { const r=await addGroupMember(group.id,fId); setMembers(p=>[...p,r.data]); setFriends(p=>p.filter(f=>f.id!==fId)); toast_(`${fName} added`); }
    catch(e) { toast_(e.response?.data?.error||'Failed','error'); }
    finally { setBusy(b=>({...b,[fId]:false})); }
  }

  async function handleRemoveMember(mId, mName) {
    if (!window.confirm(`Remove ${mName}?`)) return;
    setBusy(b=>({...b,[mId]:true}));
    try { await removeGroupMember(group.id,mId); setMembers(p=>p.filter(m=>m.id!==mId)); toast_(`${mName} removed`); }
    catch(e) { toast_(e.response?.data?.error||'Failed','error'); }
    finally { setBusy(b=>({...b,[mId]:false})); }
  }

  async function handleRazorpay(s) {
    try {
      const res = await createOrder({amount:s.amount,groupId:group.id,toUserId:s.toId});
      const {orderId,paymentId,amount:amt,key} = res.data;
      if (!window.Razorpay) {
        await new Promise((resolve,reject)=>{ const sc=document.createElement('script'); sc.src='https://checkout.razorpay.com/v1/checkout.js'; sc.onload=resolve; sc.onerror=reject; document.head.appendChild(sc); });
      }
      new window.Razorpay({ key, amount:amt, currency:'INR', name:'SplitSmart', description:`Pay ${s.to}`, order_id:orderId,
        handler: async(response)=>{ try { await verifyPayment({...response,paymentId}); toast_(`₹${s.amount} paid to ${s.to}`); await loadSettlements(); await loadPayments(); } catch{ toast_('Verification failed','error'); } },
        prefill:{name:user.name,email:user.email}, theme:{color:'#19c37d'},
      }).open();
    } catch(e) { toast_(e.response?.data?.error||'Payment failed','error'); }
  }

  function openPaymentOptions(s) {
    setPaymentModal({ open:true, settlement:s, showQr: false });
  }

  function closePaymentOptions() {
    setPaymentModal({ open:false, settlement:null, showQr:false });
  }

  async function handleMarkPaid(s) {
    if (!window.confirm(`Mark ₹${s.amount} paid to ${s.to}?`)) return;
    try { await markPaid({groupId:group.id,toUserId:s.toId,amount:s.amount}); toast_(`₹${s.amount} marked as paid`); await loadSettlements(); await loadPayments(); }
    catch { toast_('Failed','error'); }
  }

  const totalSpent = expenses.reduce((s,e)=>s+e.amount,0);
  const myPaid     = expenses.filter(e=>e.paid_by===user.id).reduce((s,e)=>s+e.amount,0);
  const maxBal     = settlements?Math.max(...settlements.balances.map(b=>Math.abs(b.balance)),1):1;
  const isCreator  = group.created_by===user.id;
  const customSum  = splitAmong.reduce((a,id)=>a+(parseFloat(customSplits[id])||0),0);

  const sCard  = { background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',overflow:'hidden' };
  const lbl    = { display:'block',fontSize:'12px',fontWeight:500,color:'var(--text2)',marginBottom:'6px' };
  const rowPad = { padding:'13px 20px' };

  return (
    <div>
      <Toast msg={toast.msg} type={toast.type} />

      {/* Header */}
      <div style={{ display:'flex',alignItems:'center',gap:'12px',marginBottom:'24px' }} className="fade-up">
        <button onClick={onBack} style={{ background:'var(--surface)',border:'1px solid var(--border)',color:'var(--text2)',borderRadius:'var(--radius-sm)',padding:'7px 14px',fontSize:'13px',fontWeight:500 }}>← Back</button>
        <div>
          <h1 style={{ fontSize:'20px',fontWeight:700,letterSpacing:'-0.02em' }}>{group.emoji} {group.name}</h1>
          {group.description&&<p style={{ fontSize:'13px',color:'var(--text3)',marginTop:'2px' }}>{group.description}</p>}
        </div>
      </div>

      {/* Stats */}
      <div style={{ display:'grid',gridTemplateColumns:'repeat(4,1fr)',gap:'10px',marginBottom:'20px' }}>
        {[
          {label:'Total Spent',v:`₹${totalSpent.toFixed(0)}`,c:'var(--accent)'},
          {label:'You Paid',v:`₹${myPaid.toFixed(0)}`,c:'var(--text)'},
          {label:'Expenses',v:expenses.length,c:'var(--text)'},
          {label:'Members',v:members.length,c:'var(--text)'},
        ].map((s,i)=>(
          <div key={s.label} className={`fade-up fade-up-${i+1}`} style={{ background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius)',padding:'14px 16px' }}>
            <div style={{ fontSize:'20px',fontWeight:700,letterSpacing:'-0.02em',color:s.c }}>{s.v}</div>
            <div style={{ fontSize:'11px',color:'var(--text3)',marginTop:'3px',fontWeight:500 }}>{s.label}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div style={{ display:'flex',gap:'2px',marginBottom:'20px',background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'4px' }}>
        {[['expenses','Expenses'],['add','Add Expense'],['settle','Settle Up'],['members','Members']].map(([id,label])=>(
          <button key={id} onClick={()=>setTab(id)} style={{ flex:1,padding:'8px',borderRadius:'6px',fontSize:'13px',fontWeight:tab===id?600:400,background:tab===id?'var(--surface2)':'transparent',color:tab===id?'var(--text)':'var(--text3)',border:tab===id?'1px solid var(--border)':'1px solid transparent' }}>{label}</button>
        ))}
      </div>

      {/* ── EXPENSES ── */}
      {tab==='expenses'&&(
        <div className="fade-up">
          {expenses.length===0?(
            <div style={{ ...sCard,padding:'48px',textAlign:'center',color:'var(--text3)' }}>
              <div style={{ fontSize:'28px',marginBottom:'12px' }}>💸</div>
              <p style={{ color:'var(--text2)',fontWeight:500,marginBottom:'4px' }}>No expenses yet</p>
              <button onClick={()=>setTab('add')} style={{ background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'var(--radius-sm)',padding:'8px 18px',fontWeight:600,fontSize:'13px',marginTop:'8px' }}>Add first expense</button>
            </div>
          ):(
            <div style={sCard}>
              {expenses.map((exp,i)=>(
                <div key={exp.id} style={{ ...rowPad,display:'flex',gap:'14px',borderBottom:i<expenses.length-1?'1px solid var(--border)':'none',opacity:busy[exp.id]?0.5:1,transition:'opacity 0.2s' }}>
                  <div style={{ width:'34px',height:'34px',borderRadius:'var(--radius-sm)',background:'var(--surface2)',border:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'center',fontSize:'16px',flexShrink:0 }}>{CAT_ICONS[exp.category]||'🧾'}</div>
                  <div style={{ flex:1 }}>
                    <div style={{ display:'flex',justifyContent:'space-between',alignItems:'flex-start' }}>
                      <div>
                        <div style={{ fontSize:'14px',fontWeight:500 }}>{exp.description}</div>
                        <div style={{ fontSize:'12px',color:'var(--text3)',marginTop:'2px' }}>
                          Paid by <span style={{ color:'var(--text2)',fontWeight:500 }}>{exp.paid_by_name}</span> · {new Date(exp.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short'})}
                        </div>
                      </div>
                      <div style={{ textAlign:'right' }}>
                        <div style={{ fontSize:'15px',fontWeight:700,letterSpacing:'-0.02em' }}>₹{exp.amount.toFixed(2)}</div>
                        <button onClick={()=>handleDeleteExpense(exp.id)} disabled={busy[exp.id]} style={{ background:'none',border:'none',color:'var(--text3)',fontSize:'12px',marginTop:'4px',padding:0 }}
                          onMouseEnter={e=>e.currentTarget.style.color='var(--danger)'}
                          onMouseLeave={e=>e.currentTarget.style.color='var(--text3)'}
                        >{busy[exp.id]?'…':'Delete'}</button>
                      </div>
                    </div>
                    {exp.splits?.length>0&&(
                      <div style={{ display:'flex',gap:'5px',flexWrap:'wrap',marginTop:'8px' }}>
                        {exp.splits.map((s,si)=>(
                          <span key={si} style={{ background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:'var(--radius-pill)',padding:'1px 9px',fontSize:'11.5px',color:'var(--text3)' }}>{s.name} · ₹{Number(s.share).toFixed(2)}</span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── ADD EXPENSE ── */}
      {tab==='add'&&(
        <div style={sCard} className="fade-up">
          <div style={{ padding:'16px 20px',borderBottom:'1px solid var(--border)' }}><span style={{ fontSize:'14px',fontWeight:600 }}>New Expense</span></div>
          <div style={{ padding:'20px' }}>
            <div style={{ display:'grid',gridTemplateColumns:'2fr 1fr',gap:'12px',marginBottom:'14px' }}>
              <div><label style={lbl}>Description</label><input value={desc} onChange={e=>setDesc(e.target.value)} placeholder="Dinner, Hotel, Petrol…" /></div>
              <div><label style={lbl}>Amount (₹)</label><input type="number" value={amount} onChange={e=>setAmount(e.target.value)} placeholder="0.00" min="0" step="0.01" /></div>
            </div>
            <div style={{ display:'grid',gridTemplateColumns:'1fr 1fr',gap:'12px',marginBottom:'14px' }}>
              <div>
                <label style={lbl}>Paid By</label>
                <select value={paidBy} onChange={e=>setPaidBy(e.target.value)}>
                  <option value="">Select…</option>
                  {members.map(m=><option key={m.id} value={m.id}>{m.name}{m.id===user.id?' (You)':''}</option>)}
                </select>
              </div>
              <div>
                <label style={lbl}>Category</label>
                <select value={category} onChange={e=>setCategory(e.target.value)}>
                  {CATEGORIES.map(c=><option key={c}>{c}</option>)}
                </select>
              </div>
            </div>

            <div style={{ marginBottom:'14px' }}>
              <label style={lbl}>Split Among</label>
              <div style={{ display:'flex',gap:'6px',flexWrap:'wrap' }}>
                {members.map(m=>{ const sel=splitAmong.includes(m.id); return (
                  <label key={m.id} style={{ display:'flex',alignItems:'center',gap:'6px',cursor:'pointer',padding:'5px 12px 5px 7px',borderRadius:'var(--radius-pill)',background:sel?'var(--accent-dim)':'var(--surface2)',border:`1px solid ${sel?'rgba(25,195,125,0.25)':'var(--border)'}`,fontSize:'13px',color:sel?'var(--accent)':'var(--text2)' }}>
                    <input type="checkbox" checked={sel} onChange={()=>setSplitAmong(p=>sel?p.filter(x=>x!==m.id):[...p,m.id])} style={{ width:'auto',margin:0,accentColor:'var(--accent)' }} />
                    {m.name}{m.id===user.id?' (You)':''}
                  </label>
                ); })}
              </div>
            </div>

            <div style={{ marginBottom:'16px' }}>
              <label style={lbl}>Split Type</label>
              <div style={{ display:'flex',gap:'6px' }}>
                {[['equal','Equal'],['custom','Custom']].map(([t,l])=>(
                  <button key={t} onClick={()=>setSplitType(t)} style={{ padding:'7px 16px',borderRadius:'var(--radius-sm)',fontSize:'13px',fontWeight:splitType===t?600:400,background:splitType===t?'var(--surface3)':'var(--surface2)',color:splitType===t?'var(--text)':'var(--text2)',border:`1px solid ${splitType===t?'var(--border2)':'var(--border)'}` }}>{l}</button>
                ))}
              </div>
              {splitType==='equal'&&splitAmong.length>0&&amount&&(
                <p style={{ fontSize:'12px',color:'var(--text3)',marginTop:'7px' }}>Each person: ₹{(parseFloat(amount)/splitAmong.length).toFixed(2)}</p>
              )}
            </div>

            {splitType==='custom'&&splitAmong.length>0&&(
              <div style={{ background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'14px',marginBottom:'16px' }}>
                {splitAmong.map(id=>{ const m=members.find(x=>x.id===id); return (
                  <div key={id} style={{ display:'flex',alignItems:'center',gap:'10px',marginBottom:'10px' }}>
                    <Avatar name={m?.name} color={m?.avatarColor} size={26} />
                    <span style={{ width:'80px',fontSize:'13px',fontWeight:500 }}>{m?.name}</span>
                    <input type="number" value={customSplits[id]||''} onChange={e=>setCustomSplits({...customSplits,[id]:e.target.value})} placeholder="0.00" style={{ maxWidth:'110px' }} />
                  </div>
                ); })}
                <div style={{ fontSize:'12px',color:Math.abs(customSum-parseFloat(amount||0))<0.02?'var(--accent)':'var(--warning)',marginTop:'6px',fontWeight:500 }}>
                  Total: ₹{customSum.toFixed(2)} / ₹{parseFloat(amount||0).toFixed(2)} {Math.abs(customSum-parseFloat(amount||0))<0.02?'✓':'← must match'}
                </div>
              </div>
            )}

            <button onClick={handleAddExpense} disabled={saving} style={{ background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'var(--radius-sm)',padding:'10px 22px',fontWeight:600,fontSize:'14px',display:'flex',alignItems:'center',gap:'8px',opacity:saving?0.7:1 }}>
              {saving&&<span className="spinner" style={{ borderTopColor:'#0a0a0a',width:'14px',height:'14px' }} />}
              {saving?'Saving…':'Save Expense'}
            </button>
          </div>
        </div>
      )}

      {/* ── SETTLE UP ── */}
      {tab==='settle'&&(
        <div className="fade-up">
          {!settlements?(
            <div style={{ display:'flex',alignItems:'center',gap:'10px',padding:'32px 0',color:'var(--text3)' }}><span className="spinner"/>Calculating…</div>
          ):(
            <>
              {/* Balances */}
              <div style={{ ...sCard,marginBottom:'14px' }}>
                <div style={{ padding:'13px 20px',borderBottom:'1px solid var(--border)' }}><span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Balances</span></div>
                {settlements.balances.map(b=>(
                  <div key={b.id} style={{ ...rowPad,borderBottom:'1px solid var(--border)' }}>
                    <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:'8px' }}>
                      <div style={{ display:'flex',alignItems:'center',gap:'10px' }}>
                        <Avatar name={b.name} color={b.avatarColor} size={28} />
                        <span style={{ fontSize:'14px',fontWeight:500 }}>{b.name}{b.id===user.id?' (You)':''}</span>
                      </div>
                      <span style={{ fontSize:'15px',fontWeight:700,letterSpacing:'-0.02em',color:b.balance>0?'var(--accent)':b.balance<0?'var(--danger)':'var(--text3)' }}>
                        {b.balance>0?'+':''}₹{b.balance.toFixed(2)}
                      </span>
                    </div>
                    <div style={{ height:'3px',background:'var(--surface2)',borderRadius:'99px',overflow:'hidden' }}>
                      <div style={{ height:'100%',background:b.balance>0?'var(--accent)':b.balance<0?'var(--danger)':'var(--border)',width:`${Math.min(Math.abs(b.balance)/maxBal*100,100)}%`,borderRadius:'99px',transition:'width 0.5s ease' }}/>
                    </div>
                    <div style={{ fontSize:'11px',color:'var(--text3)',marginTop:'5px' }}>
                      {b.balance>0?'Gets money back':b.balance<0?'Owes money':'Settled up ✓'}
                    </div>
                  </div>
                ))}
              </div>

              {/* Transactions */}
              <div style={{ ...sCard,marginBottom:'14px' }}>
                <div style={{ padding:'13px 20px',borderBottom:'1px solid var(--border)',display:'flex',justifyContent:'space-between',alignItems:'center' }}>
                  <span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Payments Needed</span>
                  <span style={{ fontSize:'12px',color:'var(--text3)',background:'var(--surface2)',border:'1px solid var(--border)',borderRadius:'var(--radius-pill)',padding:'2px 10px' }}>{settlements.settlements.length} payment{settlements.settlements.length!==1?'s':''}</span>
                </div>
                {settlements.settlements.length===0?(
                  <div style={{ padding:'40px',textAlign:'center',color:'var(--accent)',fontSize:'15px',fontWeight:600 }}>All settled up ✓</div>
                ):settlements.settlements.map((t,i)=>{
                  const isMe=t.fromId===user.id;
                  return (
                    <div key={i} style={{ ...rowPad,borderBottom:i<settlements.settlements.length-1?'1px solid var(--border)':'none',background:isMe?'rgba(25,195,125,0.03)':'transparent' }}>
                      <div style={{ display:'flex',alignItems:'center',gap:'12px',marginBottom:isMe?'12px':'0' }}>
                        <Avatar name={t.from} color={t.fromColor} size={32} />
                        <div style={{ flex:1 }}>
                          <div style={{ fontSize:'14px',fontWeight:500 }}>
                            <span style={{ fontWeight:600 }}>{isMe?'You':t.from}</span>
                            <span style={{ color:'var(--text3)',margin:'0 8px',fontSize:'13px' }}>→</span>
                            <span style={{ fontWeight:600 }}>{t.to}</span>
                          </div>
{t.toQrImage && (
  <div style={{ 
    width: '24px', height: '24px', 
    borderRadius: '6px', 
    background: `url(${t.toQrImage}) center/contain no-repeat #f8f9fa`,
    border: '1px solid var(--border)', marginTop: '4px'
  }} 
  title={`Scan ${t.to}'s QR to pay`} 
  />
)}
                        </div>
                        <Avatar name={t.to} color={t.toColor} size={32} />
                        <div style={{ fontSize:'16px',fontWeight:700,letterSpacing:'-0.02em',minWidth:'70px',textAlign:'right' }}>₹{t.amount.toFixed(2)}</div>
                      </div>
                      {isMe&&(
                        <div style={{ display:'flex',gap:'8px' }}>
                          <button onClick={()=>openPaymentOptions(t)} style={{ flex:1,background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'var(--radius-sm)',padding:'9px',fontWeight:600,fontSize:'13px' }}>Pay with Razorpay</button>
                          <button onClick={()=>handleMarkPaid(t)} style={{ flex:1,background:'var(--surface2)',color:'var(--text2)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'9px',fontWeight:500,fontSize:'13px' }}>Mark as Paid</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Payment options modal */}
              {paymentModal.open && (
                <div style={{ position:'fixed',inset:0,display:'flex',alignItems:'center',justifyContent:'center',zIndex:9999 }} onClick={closePaymentOptions}>
                  <div style={{ width:360,background:'var(--surface)',border:'1px solid var(--border)',borderRadius:'10px',padding:20,boxShadow:'var(--shadow-lg)' }} onClick={e=>e.stopPropagation()}>
                    <div style={{ display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:12 }}>
                      <div style={{ fontSize:16,fontWeight:700 }}>Pay {paymentModal.settlement?.to}</div>
                      <button onClick={closePaymentOptions} style={{ background:'transparent',border:'none',color:'var(--text3)',fontSize:18 }}>✕</button>
                    </div>
                    <div style={{ marginBottom:12 }}>
                      <div style={{ fontSize:13,color:'var(--text3)' }}>Choose a payment method or scan the recipient's QR below to pay directly.</div>
                    </div>
                    <div style={{ display:'flex',gap:8,marginBottom:12 }}>
                      <button onClick={()=>{ handleRazorpay(paymentModal.settlement); closePaymentOptions(); }} style={{ flex:1,background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'6px',padding:'10px',fontWeight:700 }}>Pay with Razorpay</button>
                      <button onClick={()=>setPaymentModal(pm=>({...pm,showQr:true}))} style={{ flex:1,background:'var(--surface2)',color:'var(--text2)',border:'1px solid var(--border)',borderRadius:'6px',padding:'10px',fontWeight:600 }}>Scan QR</button>
                    </div>
                    {paymentModal.showQr && paymentModal.settlement?.toQrImage && (
                      <div style={{ textAlign:'center' }}>
                        <div style={{ width:220,height:220,margin:'0 auto',background:`url(${paymentModal.settlement.toQrImage}) center/contain no-repeat`,border:'1px solid var(--border)',borderRadius:8 }} />
                        <div style={{ marginTop:10,fontSize:13,color:'var(--text3)' }}>Scan this QR with your UPI app to pay {paymentModal.settlement.to}</div>
                      </div>
                    )}
                    {paymentModal.showQr && !paymentModal.settlement?.toQrImage && (
                      <div style={{ fontSize:13,color:'var(--text3)' }}>No QR available for this user.</div>
                    )}
                  </div>
                </div>
              )}

              {/* Payment history */}
              {payments.length>0&&(
                <div style={sCard}>
                  <div style={{ padding:'13px 20px',borderBottom:'1px solid var(--border)' }}><span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Payment History</span></div>
                  {payments.map((p,i)=>(
                    <div key={i} style={{ ...rowPad,display:'flex',alignItems:'center',justifyContent:'space-between',borderBottom:i<payments.length-1?'1px solid var(--border)':'none' }}>
                      <div style={{ display:'flex',alignItems:'center',gap:'10px' }}>
                        <Avatar name={p.from_name} color={p.from_color} size={28} />
                        <div>
                          <div style={{ fontSize:'13px',fontWeight:500 }}>{p.from_name} → {p.to_name}</div>
                          <div style={{ fontSize:'11.5px',color:'var(--text3)' }}>{new Date(p.created_at).toLocaleDateString('en-IN',{day:'numeric',month:'short',year:'numeric'})}</div>
                        </div>
                      </div>
                      <div style={{ textAlign:'right' }}>
                        <div style={{ fontSize:'14px',fontWeight:700,color:'var(--accent)' }}>₹{p.amount.toFixed(2)}</div>
                        <div style={{ fontSize:'11px',color:p.status==='completed'?'var(--accent)':'var(--warning)',fontWeight:600,marginTop:'2px' }}>{p.status}</div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ── MEMBERS ── */}
      {tab==='members'&&(
        <div className="fade-up">
          <div style={{ ...sCard,marginBottom:'14px' }}>
            <div style={{ padding:'13px 20px',borderBottom:'1px solid var(--border)' }}><span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Members · {members.length}</span></div>
            {members.map((m,i)=>(
              <div key={m.id} style={{ ...rowPad,display:'flex',alignItems:'center',gap:'12px',borderBottom:i<members.length-1?'1px solid var(--border)':'none' }}>
                <Avatar name={m.name} color={m.avatarColor} size={34} />
                <div style={{ flex:1 }}>
                  <div style={{ fontSize:'14px',fontWeight:500 }}>{m.name} {m.id===user.id&&<span style={{ fontSize:'11px',color:'var(--accent)',fontFamily:'var(--font-mono)',fontWeight:600,marginLeft:'4px' }}>you</span>}</div>
<div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
  <span style={{ fontSize: '11.5px', color: 'var(--text3)', fontFamily: 'var(--font-mono)' }}># {m.friendId}</span>
  {m.qrImage && (
    <div style={{ 
      width: '20px', height: '20px', 
      borderRadius: '4px', 
      background: `url(${m.qrImage}) center/contain no-repeat`,
      border: '1px solid var(--border)', opacity: 0.8 
    }} 
    title="QR Code" 
    onClick={(e) => { e.stopPropagation(); window.open(m.qrImage, '_blank'); }}
    style={{ cursor: 'pointer' }}
    />
  )}
</div>
                </div>
                {m.id!==group.created_by&&(isCreator||m.id===user.id)&&(
                  <button onClick={()=>handleRemoveMember(m.id,m.name)} disabled={busy[m.id]} style={{ background:'none',color:'var(--text3)',border:'1px solid var(--border)',borderRadius:'var(--radius-sm)',padding:'5px 12px',fontSize:'12px' }}
                    onMouseEnter={e=>{e.currentTarget.style.color='var(--danger)';e.currentTarget.style.borderColor='var(--danger)';}}
                    onMouseLeave={e=>{e.currentTarget.style.color='var(--text3)';e.currentTarget.style.borderColor='var(--border)';}}
                  >{busy[m.id]?'…':m.id===user.id?'Leave':'Remove'}</button>
                )}
              </div>
            ))}
          </div>

          {friends.length>0&&(
            <div style={sCard}>
              <div style={{ padding:'13px 20px',borderBottom:'1px solid var(--border)' }}><span style={{ fontSize:'12px',fontWeight:600,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'0.06em' }}>Add Friends</span></div>
              {friends.map((f,i)=>(
                <div key={f.id} style={{ ...rowPad,display:'flex',alignItems:'center',gap:'12px',borderBottom:i<friends.length-1?'1px solid var(--border)':'none' }}>
                  <Avatar name={f.name} color={f.avatarColor} size={34} />
                  <div style={{ flex:1 }}>
                    <div style={{ fontSize:'14px',fontWeight:500 }}>{f.name}</div>
                    <div style={{ fontSize:'11.5px',color:'var(--text3)',fontFamily:'var(--font-mono)' }}>#{f.friendId}</div>
                  </div>
                  <button onClick={()=>handleAddFriend(f.id,f.name)} disabled={busy[f.id]} style={{ background:'var(--accent)',color:'#0a0a0a',border:'none',borderRadius:'var(--radius-sm)',padding:'6px 14px',fontSize:'12px',fontWeight:600 }}>
                    {busy[f.id]?'…':'Add'}
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
