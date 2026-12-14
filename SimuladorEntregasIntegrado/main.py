import tkinter as tk
from tkinter import messagebox
from interfaz import AplicacionSimulador

if __name__ == '__main__':
    ventana = tk.Tk()
    try:
        AplicacionSimulador(ventana)
    except RuntimeError as exc:
        messagebox.showerror('Configuración requerida', str(exc))
        ventana.destroy()
    else:
        ventana.mainloop()
