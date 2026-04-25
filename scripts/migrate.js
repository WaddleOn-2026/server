const fs = require('fs')
const path = require('path')
const mysql = require('mysql2/promise')

const config = require('../config/config.json')


async function ensureMigrationTable(connection) {
    await connection.query(`
        CREATE TABLE IF NOT EXISTS schema_migrations (
            id varchar(255) NOT NULL,
            appliedAt datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
            PRIMARY KEY (id)
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4
    `)
}

async function getAppliedMigrations(connection) {
    const [rows] = await connection.query('SELECT id FROM schema_migrations')

    return new Set(rows.map(row => row.id))
}

async function applyMigration(connection, file) {
    const migrationPath = path.join(__dirname, '..', 'migrations', file)
    const sql = fs.readFileSync(migrationPath, 'utf8')

    await connection.beginTransaction()

    try {
        await connection.query(sql)
        await connection.query('INSERT INTO schema_migrations (id) VALUES (?)', [file])
        await connection.commit()
        console.log(`[migrate] Applied ${file}`)

    } catch (error) {
        await connection.rollback()
        throw error
    }
}

async function main() {
    const db = config.database
    const connection = await mysql.createConnection({
        host: db.host,
        user: db.user,
        password: db.password,
        database: db.database,
        multipleStatements: true
    })

    try {
        await ensureMigrationTable(connection)

        const applied = await getAppliedMigrations(connection)
        const migrationDir = path.join(__dirname, '..', 'migrations')
        const files = fs.readdirSync(migrationDir)
            .filter(file => file.endsWith('.sql'))
            .sort()

        for (const file of files) {
            if (!applied.has(file)) {
                await applyMigration(connection, file)
            }
        }

        console.log('[migrate] Done')

    } finally {
        await connection.end()
    }
}

main().catch(error => {
    console.error('[migrate] Failed:', error)
    process.exit(1)
})
