/* =============================================================================
   Serveur de production (LXC) : le même serveur que « npm run dev », avec :
     - seuls les fichiers publics servis (liste PUBLICS de serveur-dev.js) ;
     - en-têtes de cache (polices et images une semaine, le reste revalidé) ;
     - arrêt propre sur SIGTERM (systemctl restart / stop).
     npm start      variables : PORT (3000), HOST (0.0.0.0)
   Derrière un reverse proxy, mettre HOST=127.0.0.1.
   ============================================================================= */

import { creerServeur } from './serveur-dev.js';

const port = Number(process.env.PORT) || 3000;
const hote = process.env.HOST || '0.0.0.0';
const serveur = creerServeur({ production: true });

serveur.keepAliveTimeout = 65_000; // plus long que celui d'un reverse proxy courant
serveur.listen(port, hote, () => console.log(`Musée en production sur http://${hote}:${port}/`));

// Arrêt propre : on finit les requêtes en cours, puis on quitte (10 s au plus).
for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`${signal} reçu, arrêt du musée…`);
    serveur.close(() => process.exit(0));
    serveur.closeIdleConnections?.();
    setTimeout(() => process.exit(0), 10_000).unref();
  });
}
