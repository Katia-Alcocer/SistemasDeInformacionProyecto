import React,{useState} from 'react';
import {api} from '../api/client.js';

export default function PhotoUploader({endpoint,label='Fotografía',available=false,onSaved}){
  const [busy,setBusy]=useState(false),[error,setError]=useState('');
  async function submit(event){event.preventDefault();const form=event.currentTarget,file=form.elements.archivo.files[0];if(!file){setError('Selecciona una fotografía');return;}setBusy(true);setError('');try{await api(endpoint,{method:'POST',headers:{'Content-Type':file.type},body:file});form.reset();await onSaved?.();}catch(e){setError(e.message);}finally{setBusy(false);}}
  return <section className="photo-uploader"><h4>{label}</h4>{available&&<img className="person-photo" src={`/api/v1${endpoint}`} alt={label}/>}<form onSubmit={submit}><label>Archivo de fotografía<input name="archivo" type="file" accept="image/png,image/jpeg" required/></label><button disabled={busy}>{busy?'Guardando…':available?'Actualizar fotografía':'Guardar fotografía'}</button></form>{error&&<p role="alert">{error}</p>}</section>;
}
