import { useEffect, useState } from 'react';
import { supabase } from '../../supabaseClient';
import './season.css';

async function readSeason() {
  const {data,error} = await supabase.from('eyr_season').select('enabled').eq('singleton',true).single();
  if (error) throw error;
  return data.enabled;
}

export function SeasonSwitch() {
  const [enabled,setEnabled] = useState(null);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  useEffect(()=>{readSeason().then(setEnabled).catch(()=>setError('No se pudo cargar la temporada.'));},[]);
  async function toggle() {
    setBusy(true);
    setError('');
    try {
      const next = !enabled;
      const {error} = await supabase.rpc('set_eyr_season',{p_enabled:next});
      if (error) throw error;
      setEnabled(next);
      window.dispatchEvent(new CustomEvent('eyr-season',{detail:next}));
    } catch {setError('No se pudo guardar el cambio. Se requiere administración de EyR.');}
    finally {setBusy(false);}
  }
  return <div><label><input type="checkbox" role="switch" checked={enabled===true} disabled={enabled===null || busy} onChange={toggle}/> Ambiente navideño · Todo el sitio</label>{error && <p role="alert">{error}</p>}</div>;
}

export function Season() {
  const [enabled,setEnabled] = useState(false);
  useEffect(()=>{
    let version = 0;
    async function refresh() {
      const request = ++version;
      try {const value = await readSeason(); if(request===version)setEnabled(value);} catch { /* Retry on focus. */ }
    }
    function changed(e) {version++; setEnabled(e.detail);}
    refresh();
    const timer = setInterval(()=>{if(!document.hidden)refresh();},60000);
    window.addEventListener('focus',refresh);
    window.addEventListener('eyr-season',changed);
    return ()=>{version++; clearInterval(timer); window.removeEventListener('focus',refresh); window.removeEventListener('eyr-season',changed);};
  },[]);
  useEffect(()=>{
    document.documentElement.classList.toggle('eyr-christmas',enabled);
    return ()=>document.documentElement.classList.remove('eyr-christmas');
  },[enabled]);
  if (!enabled) return null;
  return <div aria-hidden="true" className="eyr-season"><div className="eyr-lights"/><div className="eyr-evergreen"/>
    {Array.from({length:22},(_,i)=><i key={i} style={{left:((i*37+3)%100)+'%',animationDuration:(12+i%8)+'s',animationDelay:-(i*5.17)+'s',fontSize:(10+i%6)+'px'}}>❄</i>)}
  </div>;
}
