import { useCallback, useEffect, useState } from 'react';
import { Geolocation } from '@capacitor/geolocation';
import { Capacitor } from '@capacitor/core';
import { supabase, supabaseConfigured } from './lib/supabase';

const blank = { nome_trajeto: '', inicio: null, fim: null };
const pointText = p => p ? `${Number(p.lat).toFixed(5)}, ${Number(p.lng).toFixed(5)}` : 'Ainda não marcado';
function distance(a,b) {
  if (!a || !b) return '0,0';
  const rad=n=>n*Math.PI/180, dl=rad(b.lat-a.lat), dg=rad(b.lng-a.lng);
  const h=Math.sin(dl/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dg/2)**2;
  return (12742*Math.asin(Math.sqrt(h))).toFixed(1).replace('.',',');
}

export default function App() {
  const [session,setSession]=useState(null), [mode,setMode]=useState('entrar');
  const [email,setEmail]=useState(''), [password,setPassword]=useState('');
  const [routes,setRoutes]=useState([]), [draft,setDraft]=useState(blank), [editing,setEditing]=useState(null);
  const [view,setView]=useState('lista'), [busy,setBusy]=useState(false), [message,setMessage]=useState('');

  useEffect(()=>{
    if(!supabaseConfigured)return;
    supabase.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=supabase.auth.onAuthStateChange((_event,next)=>{setSession(next);if(!next)setRoutes([])});
    return()=>subscription.unsubscribe();
  },[]);

  const loadRoutes=useCallback(async()=>{
    if(!session)return;
    const {data,error}=await supabase.from('rotas_bike').select('*').order('created_at',{ascending:false});
    if(error)setMessage(`Falha ao carregar: ${error.message}`); else setRoutes(data||[]);
  },[session]);
  useEffect(()=>{loadRoutes()},[loadRoutes]);

  async function authenticate(e){
    e.preventDefault();setBusy(true);setMessage('');
    const result=mode==='entrar'
      ?await supabase.auth.signInWithPassword({email,password})
      :await supabase.auth.signUp({email,password});
    if(result.error)setMessage(result.error.message);
    else if(mode==='criar'&&!result.data.session)setMessage('Conta criada. Confirme seu e-mail e depois entre.');
    setBusy(false);
  }
  async function mark(which){
    setBusy(true);setMessage('');
    try{
      if(Capacitor.isNativePlatform()){
        let {location}=await Geolocation.checkPermissions();
        if(location!=='granted')({location}=await Geolocation.requestPermissions({permissions:['location']}));
        if(location!=='granted')throw new Error('Permissao de localizacao negada. Ative em Configuracoes do Android > Apps > BikeTrack Urbano > Permissoes > Localizacao.');
      }
      const p=await Geolocation.getCurrentPosition({enableHighAccuracy:true,timeout:30000});
      setDraft(d=>({...d,[which]:{lat:p.coords.latitude,lng:p.coords.longitude}}));
    }catch(error){
      const detail=String(error?.message||'');
      setMessage(/0007|services are not enabled|location services/i.test(detail)
        ?'Ative a localizacao (GPS) do aparelho e tente novamente.'
        :detail||'Nao foi possivel obter a localizacao. Confira as permissoes e tente novamente.');
    }finally{setBusy(false)}
  }
  async function save(e){
    e.preventDefault();
    if(!draft.nome_trajeto.trim()||!draft.inicio||!draft.fim){setMessage('Informe o nome e marque o início e o fim pelo GPS.');return}
    setBusy(true);setMessage('');
    const row={nome_trajeto:draft.nome_trajeto.trim(),lat_inicio:draft.inicio.lat,lng_inicio:draft.inicio.lng,lat_fim:draft.fim.lat,lng_fim:draft.fim.lng};
    const result=editing
      ?await supabase.from('rotas_bike').update(row).eq('id',editing)
      :await supabase.from('rotas_bike').insert({...row,user_id:session.user.id});
    if(result.error)setMessage(`Erro ao salvar: ${result.error.message}`);
    else{setDraft(blank);setEditing(null);setView('lista');await loadRoutes()}
    setBusy(false);
  }
  function editRoute(r){
    setDraft({nome_trajeto:r.nome_trajeto,inicio:{lat:r.lat_inicio,lng:r.lng_inicio},fim:{lat:r.lat_fim,lng:r.lng_fim}});
    setEditing(r.id);setView('nova');setMessage('');
  }
  async function deleteRoute(id){
    if(!window.confirm('Excluir esta pedalada?'))return;
    const {error}=await supabase.from('rotas_bike').delete().eq('id',id);
    if(error)setMessage(`Erro ao excluir: ${error.message}`);else await loadRoutes();
  }
  if(!supabaseConfigured)return <main className="center"><section className="panel setup"><span className="badge">BIKETRACK URBANO</span><h1>Configure o Supabase</h1><p>Copie <code>.env.example</code> para <code>.env</code>, preencha a URL do projeto e a chave pública (anon/publishable) e reinicie o Vite.</p><p>Depois execute <code>supabase/rotas_bike.sql</code> no SQL Editor do Supabase.</p></section></main>;
  if(!session)return <main className="center"><section className="panel auth"><span className="badge">PEDALE E REGISTRE</span><h1>BikeTrack Urbano</h1><p className="muted">Entre para guardar suas pedaladas com GPS.</p>{message&&<p className="notice">{message}</p>}<form className="stack" onSubmit={authenticate}><label>E-mail<input type="email" required value={email} onChange={e=>setEmail(e.target.value)}/></label><label>Senha<input type="password" minLength="6" required value={password} onChange={e=>setPassword(e.target.value)}/></label><button className="primary" disabled={busy}>{busy?'Aguarde…':mode==='entrar'?'Entrar':'Criar conta'}</button></form><button className="link" onClick={()=>{setMode(mode==='entrar'?'criar':'entrar');setMessage('')}}>{mode==='entrar'?'Ainda não tenho conta':'Já tenho conta'}</button></section></main>;

  return <div className="app">
    <header className="topbar"><div><span className="badge">BIKETRACK URBANO</span><h1>Suas pedaladas</h1></div><div className="account"><span>{session.user.email}</span><button className="secondary" onClick={()=>supabase.auth.signOut()}>Sair</button></div></header>
    <nav className="tabs"><button className={view==='lista'?'active':''} onClick={()=>{setView('lista');setMessage('')}}>Pedaladas</button><button className={view==='nova'?'active':''} onClick={()=>{setDraft(blank);setEditing(null);setView('nova');setMessage('')}}>Marcar GPS</button><button className={view==='sobre'?'active':''} onClick={()=>setView('sobre')}>Sobre</button></nav>
    <main className="content">{message&&<p className="notice" role="status">{message}</p>}
      {view==='lista'&&<><div className="heading"><div><p className="eyebrow">HISTÓRICO</p><h2>Minhas pedaladas</h2><p className="muted">{routes.length} trajeto(s) salvo(s)</p></div><button className="primary" onClick={()=>{setDraft(blank);setEditing(null);setView('nova')}}>+ Nova pedalada</button></div>
      {!routes.length?<section className="panel empty"><h3>Seu histórico começa aqui</h3><p>Marque o início e o fim para salvar sua primeira pedalada.</p></section>:<div className="route-grid">{routes.map(r=><article className="panel route-card" key={r.id}><div className="route-title"><h3>{r.nome_trajeto}</h3><span className="chip">≈ {distance({lat:r.lat_inicio,lng:r.lng_inicio},{lat:r.lat_fim,lng:r.lng_fim})} km</span></div><p className="coords">{pointText({lat:r.lat_inicio,lng:r.lng_inicio})} → {pointText({lat:r.lat_fim,lng:r.lng_fim})}</p><p className="muted small">{new Date(r.created_at).toLocaleString('pt-BR')} · distância em linha reta</p><div className="actions"><button className="secondary" onClick={()=>editRoute(r)}>Editar</button><button className="danger" onClick={()=>deleteRoute(r.id)}>Excluir</button></div></article>)}</div>}</>}
      {view==='nova'&&<section className="panel form"><p className="eyebrow">{editing?'EDITAR TRAJETO':'NOVA PEDALADA'}</p><h2>{editing?'Atualize sua pedalada':'Marque seu trajeto'}</h2><form className="stack" onSubmit={save}><label>Nome do trajeto<input required placeholder="Ex.: Casa para o trabalho" value={draft.nome_trajeto} onChange={e=>setDraft({...draft,nome_trajeto:e.target.value})}/></label><div className="gps-grid">{[['inicio','Início'],['fim','Fim']].map(([key,label])=><div className="gps" key={key}><div><p className="eyebrow">{label}</p><p className="coords">{pointText(draft[key])}</p></div><button type="button" className="secondary" disabled={busy||(key==='fim'&&!draft.inicio)} onClick={()=>mark(key)}>{busy?'Obtendo…':draft[key]?'Marcar de novo':'Usar GPS'}</button></div>)}</div><p className="muted small">A distância é aproximada, em linha reta entre os pontos GPS.</p><div className="actions"><button type="button" className="secondary" onClick={()=>{setView('lista');setDraft(blank);setEditing(null)}}>Cancelar</button><button className="primary" disabled={busy}>{busy?'Salvando…':editing?'Salvar alterações':'Salvar pedalada'}</button></div></form></section>}
      {view==='sobre'&&<section className="panel form"><p className="eyebrow">SOBRE</p><h2>BikeTrack Urbano</h2><p>Registre o nome e os pontos GPS de início e fim das suas pedaladas. Seus registros ficam associados à sua conta e protegidos pelas políticas RLS do Supabase.</p><p className="muted small">A distância exibida é em linha reta, não o caminho real pelas ruas.</p></section>}
    </main>
  </div>;
}
