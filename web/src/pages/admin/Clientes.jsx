import { useId, useState } from 'react'
import { usuarios } from '../../api/endpoints'
import { useApi } from '../../hooks/useApi'
import { Avatar, Boton, Carga, Chip, Encabezado, Modal, Panel, Tabla, useAccion } from '../../components/ui'
import { FiltroEstado } from './Pedidos'
import { iniciales, nombreCompleto, textoEstado } from '../../utils/formato'
import { NOMBRE_PERFIL } from '../../utils/adaptacion'

const ESTADOS = ['ACTIVO', 'SUSPENDIDO', 'INACTIVO']

// Also used in Vendedores.jsx. The current API does not save a reason, so do not collect one.
export function DialogoSuspension({ objetivo, nombre, alCerrar, alConfirmar, accion }) {
  const ayudaId = useId()
  return <Modal abierto={!!objetivo} alCerrar={()=>{if(!accion.ocupado)alCerrar()}} titulo="Restringir acceso">
    <div className="suspension-opciones" aria-describedby={ayudaId}>
      <p><b>{nombre}</b></p>
      <p id={ayudaId}>Elige cómo quieres restringir el acceso de esta cuenta.</p>
      <dl className="pedido-datos">
        <div><dt>Suspender temporalmente</dt><dd>La cuenta no podrá utilizar la tienda hasta que la vuelvas a activar.</dd></div>
        <div><dt>Bloquear cuenta</dt><dd>La cuenta quedará inactiva hasta que decidas activarla de nuevo.</dd></div>
      </dl>
      <p className="fe" role="alert">{accion.error}</p>
      <div className="ac">
        <Boton variante="gy" disabled={accion.ocupado} onClick={alCerrar}>Cancelar</Boton>
        <Boton variante="y" disabled={accion.ocupado} onClick={()=>alConfirmar('SUSPENDIDO')}>Suspender</Boton>
        <Boton variante="r" disabled={accion.ocupado} onClick={()=>alConfirmar('INACTIVO')}>Bloquear</Boton>
      </div>
    </div>
  </Modal>
}

export default function Clientes() {
  const [estado, setEstado] = useState('')
  const [ver, setVer] = useState(null)
  const [suspender, setSuspender] = useState(null)
  const lista = useApi(() => usuarios.listar({ rol: 'COMPRADOR', estado, limit: 200 }), [estado])
  const accion = useAccion()
  const cambiar = async (u, nuevo) => {
    const titulo = nuevo === 'ACTIVO' ? '¿Activar esta cuenta?' : nuevo === 'SUSPENDIDO' ? '¿Suspender esta cuenta?' : '¿Bloquear esta cuenta?'
    const ok = await accion.ejecutar(() => usuarios.cambiarEstado(u.id_usuario, nuevo), nuevo === 'ACTIVO' ? 'Cliente activado' : `Cliente ${textoEstado(nuevo).toLowerCase()}`, {confirmacion:{titulo,detalle:nombreCompleto(u),aceptar:'Sí, continuar',peligro:nuevo!=='ACTIVO'}})
    if (ok) { setSuspender(null); setVer(null); lista.recargar() }
  }
  return <>
    <Encabezado titulo="Gestión de usuarios"><FiltroEstado valor={estado} alCambiar={setEstado} estados={ESTADOS} texto={textoEstado} /></Encabezado>
    {accion.error && !suspender && <div className="bn" role="alert">{accion.error}</div>}
    <Panel><Carga estado={lista}>{filas=><Tabla filas={filas} clave={u=>u.id_usuario} alClic={setVer} columnas={[
      { titulo:'Foto', celda:u=><Avatar texto={iniciales(nombreCompleto(u))}/> },
      { titulo:'Nombre', celda:u=><button type="button" className="ln" onClick={()=>setVer(u)}>{nombreCompleto(u)}</button> },
      { titulo:'Correo', celda:u=>u.correo },
      { titulo:'Edad', celda:u=>u.edad??'—' },
      { titulo:'Estado', celda:u=><Chip estado={u.estado}/> }
    ]}/>}</Carga></Panel>
    <Modal abierto={!!ver} alCerrar={()=>setVer(null)} titulo="Detalle del cliente">{ver&&<>
      <div className="dh"><Avatar texto={iniciales(nombreCompleto(ver))}/><div><div className="n">{nombreCompleto(ver)}</div>{ver.correo}</div><div className="r2"><Chip estado={ver.estado}/></div></div>
      <div className="sx"><div><b>Edad</b><div className="bx">{ver.edad??'—'}</div></div><div><b>Perfil de interfaz</b><div className="bx" style={{fontSize:16}}>{NOMBRE_PERFIL[ver.perfil_adaptacion?.perfil]??ver.perfil_adaptacion?.perfil??'—'}</div></div></div>
      <h3>Intereses</h3>{(ver.intereses??[]).map(c=>c.nombre).join(', ')||'Sin intereses registrados.'}
      <div className="ac"><Boton variante="gy" onClick={()=>setVer(null)}>Cerrar</Boton>{ver.estado==='ACTIVO'?<Boton variante="r" onClick={()=>{setSuspender(ver);accion.setError('')}}>Suspender</Boton>:<Boton variante="g" disabled={accion.ocupado} onClick={()=>cambiar(ver,'ACTIVO')}>Activar</Boton>}</div>
    </>}</Modal>
    <DialogoSuspension key={suspender?.id_usuario} objetivo={suspender} nombre={suspender?`Cliente: ${nombreCompleto(suspender)}`:''} alCerrar={()=>setSuspender(null)} alConfirmar={nuevo=>cambiar(suspender,nuevo)} accion={accion}/>
  </>
}
