import tkinter as tk
from tkinter import ttk, messagebox
from cliente_api import ClienteSimulador
from concurrent.futures import ThreadPoolExecutor

class AplicacionSimulador:
    def __init__(self, ventana):
        self.ventana = ventana
        ventana.title("Simulador de entregas | E-commerce")
        ventana.geometry("1000x620")
        ventana.minsize(820, 520)
        ventana.configure(bg="#f3f5f9")
        self.simulador = ClienteSimulador()
        self.executor = ThreadPoolExecutor(max_workers=1)
        self.ocupado = False
        self._estilos()
        self._interfaz()
        self.actualizar()

    def _estilos(self):
        estilo = ttk.Style()
        estilo.theme_use("clam")
        estilo.configure("Treeview", rowheight=32, font=("Segoe UI", 10))
        estilo.configure("Treeview.Heading", font=("Segoe UI", 10, "bold"), padding=8)

    def _interfaz(self):
        header = tk.Frame(self.ventana, bg="#17243b", padx=28, pady=22)
        header.pack(fill="x")
        tk.Label(header, text="SIMULADOR DE ENTREGAS", bg="#17243b", fg="#9fb7ff",
                 font=("Segoe UI", 10, "bold")).pack(anchor="w")
        tk.Label(header, text="Panel de control de pedidos", bg="#17243b", fg="white",
                 font=("Segoe UI", 22, "bold")).pack(anchor="w", pady=(5, 0))

        body = tk.Frame(self.ventana, bg="#f3f5f9", padx=28, pady=22)
        body.pack(fill="both", expand=True)

        resumen = tk.Frame(body, bg="#f3f5f9")
        resumen.pack(fill="x", pady=(0, 20))
        self.lbl_enviados = self._tarjeta(resumen, "PEDIDOS ENVIADOS", "#2457c5")
        self.lbl_entregados = self._tarjeta(resumen, "PEDIDOS ENTREGADOS", "#218653")

        barra = tk.Frame(body, bg="#f3f5f9")
        barra.pack(fill="x", pady=(0, 10))
        tk.Label(barra, text="Pedidos disponibles para entrega", bg="#f3f5f9",
                 fg="#202c40", font=("Segoe UI", 15, "bold")).pack(side="left")
        self.btn_actualizar = ttk.Button(barra, text="Actualizar", command=self.actualizar)
        self.btn_actualizar.pack(side="right")

        cols = ("pedido", "envio_id", "cp", "envio", "estimada", "estado")
        self.tabla = ttk.Treeview(body, columns=cols, show="headings", height=7)
        for col, titulo, ancho in [
            ("pedido","Pedido",85),("envio_id","Identificador de envío",210),("cp","Código postal",120),
            ("envio","Fecha de envío",130),("estimada","Entrega estimada",145),("estado","Estado",110)
        ]:
            self.tabla.heading(col, text=titulo)
            self.tabla.column(col, width=ancho, anchor="center")
        self.tabla.pack(fill="x")

        acciones = tk.Frame(body, bg="#f3f5f9")
        acciones.pack(fill="x", pady=14)
        self.btn_simular = tk.Button(acciones, text="SIMULAR ENTREGA DEL PEDIDO SELECCIONADO",
                  command=self.simular, bg="#315be8", fg="white", relief="flat",
                  padx=18, pady=12, font=("Segoe UI", 10, "bold"),
                  cursor="hand2")
        self.btn_simular.pack(side="left")
        tk.Label(acciones, text="Selecciona un pedido de la tabla.",
                 bg="#f3f5f9", fg="#687386").pack(side="left", padx=14)

        tk.Label(body, text="Últimas entregas simuladas", bg="#f3f5f9",
                 fg="#202c40", font=("Segoe UI", 13, "bold")).pack(anchor="w", pady=(8, 8))
        self.historial = ttk.Treeview(body, columns=("pedido","envio_id","fecha"),
                                      show="headings", height=4)
        for col, titulo, ancho in [
            ("pedido","Pedido",100),("envio_id","Identificador de envío",250),("fecha","Fecha de entrega",220)
        ]:
            self.historial.heading(col, text=titulo)
            self.historial.column(col, width=ancho, anchor="center")
        self.historial.pack(fill="x")

        self.estado = tk.StringVar(value="Conectando con el servidor…")
        tk.Label(self.ventana, textvariable=self.estado,
                 bg="#e9edf5", fg="#34435b", pady=9, wraplength=780).pack(fill="x", side="bottom")

    def _tarjeta(self, padre, titulo, color):
        marco = tk.Frame(padre, bg="white", padx=20, pady=14,
                         highlightthickness=1, highlightbackground="#e1e6ef")
        marco.pack(side="left", fill="x", expand=True, padx=(0, 12))
        tk.Label(marco, text=titulo, bg="white", fg="#687386",
                 font=("Segoe UI", 9, "bold")).pack(anchor="w")
        etiqueta = tk.Label(marco, text="0", bg="white", fg=color,
                            font=("Segoe UI", 24, "bold"))
        etiqueta.pack(anchor="w", pady=(5, 0))
        return etiqueta

    def _ejecutar(self, operacion, al_completar):
        if self.ocupado:
            return
        self.ocupado = True
        self.btn_actualizar.config(state="disabled")
        self.btn_simular.config(state="disabled")
        self.estado.set("Comunicando con el servidor…")
        futuro = self.executor.submit(operacion)

        def comprobar():
            if not futuro.done():
                self.ventana.after(100, comprobar)
                return
            self.ocupado = False
            self.btn_actualizar.config(state="normal")
            self.btn_simular.config(state="normal")
            try:
                resultado = futuro.result()
            except Exception as error:
                self.estado.set(str(error))
                messagebox.showerror("No se pudo completar", str(error))
                return
            al_completar(resultado)

        self.ventana.after(100, comprobar)

    def actualizar(self):
        self._ejecutar(self.simulador.listar, self._mostrar)

    def _mostrar(self, pedidos):
        for tabla in (self.tabla, self.historial):
            for item in tabla.get_children():
                tabla.delete(item)
        enviados = [p for p in pedidos if p.get("estado") == "ENVIADO"]
        entregados = [p for p in pedidos if p.get("estado") == "ENTREGADO"]
        self.lbl_enviados.config(text=str(len(enviados)))
        self.lbl_entregados.config(text=str(len(entregados)))
        for p in enviados:
            self.tabla.insert("", "end", iid=str(p["id_pedido"]), values=(
                p["id_pedido"], p["id_envio"], p["codigo_postal"],
                p["fecha_envio"].replace("T", " "), p["fecha_estimada"], p["estado"]))
        for p in sorted(entregados, key=lambda x: x.get("fecha_entrega_real", ""), reverse=True)[:8]:
            self.historial.insert("", "end", values=(p["id_pedido"], p["id_envio"],
                p.get("fecha_entrega_real", "—").replace("T", " ")))
        self.estado.set("Servidor del simulador conectado · " + ("Selecciona un pedido para entregar." if enviados else "No hay pedidos pendientes. Pulsa Actualizar después de registrar un envío."))

    def simular(self):
        seleccion = self.tabla.selection()
        if not seleccion:
            messagebox.showwarning("Selección requerida", "Selecciona un pedido.")
            return
        id_pedido = int(seleccion[0])
        if not messagebox.askyesno("Confirmar", f"¿Confirmar la entrega del pedido #{id_pedido} en E-COMMERCE?"):
            return

        def completado(pedido):
            messagebox.showinfo("Entrega confirmada", f"E-COMMERCE confirmó el pedido #{id_pedido} como ENTREGADO.")
            self.actualizar()

        self._ejecutar(lambda: self.simulador.simular_entrega(id_pedido), completado)
