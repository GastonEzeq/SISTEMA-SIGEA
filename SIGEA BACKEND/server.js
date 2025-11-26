const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');

const app = express();
app.use(cors());
app.use(bodyParser.json());

// CONEXIÓN A MYSQL
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '', // <--- REVISA ESTO. Si tienes contraseña, ponla aquí.
    database: 'sigea_db'
});

db.connect(err => {
    if (err) {
        console.error('❌ Error conectando a MySQL:', err.message);
        console.log('⚠️ Asegúrate de que XAMPP/MySQL esté encendido.');
        return;
    }
    console.log('✅ Conectado a MySQL exitosamente');
});

// ... (Resto de las rutas igual que antes) ...
// LOGIN
app.post('/api/login', (req, res) => {
    const { username, password } = req.body;
    db.query('SELECT * FROM usuarios WHERE username = ? AND password = ?', [username, password], (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length > 0) {
            res.json({ success: true, user: { name: results[0].nombre_completo, role: results[0].role } });
        } else {
            res.json({ success: false, message: 'Credenciales inválidas' });
        }
    });
});

// GUARDAR PACKING LIST
app.post('/api/packing-list', (req, res) => {
    const d = req.body;
    // Usamos un lote fijo o dinámico
    const loteId = d.lote_id || '99201'; 

    const sql = `
        INSERT INTO packing_lists 
        (lote_id, factura_numero, fecha_emision, lugar_emision, cant_bultos, peso_bruto, peso_neto, volumen, tipo_embalaje, descripcion_mercaderia)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `;
    const values = [loteId, d.factura_numero, d.fecha_emision, d.lugar_emision, d.cant_bultos, d.peso_bruto, d.peso_neto, d.volumen, d.tipo_embalaje, d.descripcion_mercaderia];

    db.query(sql, values, (err) => {
        if (err) {
            console.error('Error insertando:', err.message);
            return res.status(500).json({ error: err.message });
        }
        
        // Actualizar flag en operaciones
        const sqlOp = `INSERT INTO operaciones (lote_id, doc_packing) VALUES (?, 1) ON DUPLICATE KEY UPDATE doc_packing=1`;
        db.query(sqlOp, [loteId], (err) => {
            res.json({ success: true });
        });
    });
});

// ... (Otras rutas) ...

app.listen(3000, () => console.log('🚀 Servidor listo en http://localhost:3000'));