-- Numéro de téléphone des comptes. Obligatoire en pratique pour le super admin :
-- il est demandé après l'email / mot de passe à chaque connexion.
ALTER TABLE users ADD COLUMN phone VARCHAR(30);
