// scripts/create-commercial.js
const { Pool } = require('pg');
const bcrypt = require('bcrypt');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

const createCommercial = async ({ name, email, password, phone, zone, commission_rate }) => {
  // Validations
  if (!name || !email || !password) {
    console.error('❌ Paramètres requis : --name, --email, --password');
    process.exit(1);
  }
  if (password.length < 8) {
    console.error('❌ Le mot de passe doit faire au moins 8 caractères');
    process.exit(1);
  }

  try {
    // 1. Vérifier que l'email n'est pas déjà utilisé
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      console.error(`❌ Un compte existe déjà avec ${email} (ID ${existing.rows[0].id})`);
      process.exit(1);
    }

    // 2. Hasher le mot de passe (12 rounds = très sécurisé)
    const hash = await bcrypt.hash(password, 12);

    // 3. Insérer en base — email_verified=true directement
    const result = await pool.query(
      `INSERT INTO users
        (name, email, password, role, email_verified, phone, zone, commission_rate, hired_at)
       VALUES ($1, $2, $3, 'commercial', true, $4, $5, $6, CURRENT_DATE)
       RETURNING id, name, email, role, phone, zone, commission_rate, hired_at`,
      [name, email, hash, phone || null, zone || null, commission_rate || 0]
    );

    const u = result.rows[0];

    // 4. Affichage sécurisé (le mot de passe en clair n'est affiché qu'une seule fois)
    console.log('\n✅ Compte commercial créé avec succès\n');
    console.log('━'.repeat(55));
    console.log(`  ID              : ${u.id}`);
    console.log(`  Nom             : ${u.name}`);
    console.log(`  Email           : ${u.email}`);
    console.log(`  Rôle            : ${u.role}`);
    if (u.phone)             console.log(`  Téléphone       : ${u.phone}`);
    if (u.zone)              console.log(`  Zone            : ${u.zone}`);
    if (u.commission_rate)   console.log(`  Taux commission : ${u.commission_rate}%`);
    console.log(`  Embauché le     : ${new Date(u.hired_at).toLocaleDateString('fr-FR')}`);
    console.log('━'.repeat(55));
    console.log('\n🔐 Identifiants de connexion :');
    console.log(`   URL      : /login`);
    console.log(`   Email    : ${email}`);
    console.log(`   Password : ${password}`);
    console.log('\n⚠️  Notez ce mot de passe — il ne sera plus jamais affiché.\n');
  } catch (err) {
    console.error('❌ Erreur :', err.message);
    process.exit(1);
  } finally {
    await pool.end();
  }
};

// Lecture des arguments CLI : --name="Serge" --email="serge@exo-master.com" --password="..."
const args = process.argv.slice(2);
const params = {};
args.forEach((arg) => {
  const [key, ...rest] = arg.split('=');
  params[key.replace(/^--/, '')] = rest.join('=').replace(/^["']|["']$/g, '');
});

createCommercial({
  name: params.name,
  email: params.email,
  password: params.password,
  phone: params.phone,
  zone: params.zone,
  commission_rate: params.commission_rate ? parseFloat(params.commission_rate) : 5,
});