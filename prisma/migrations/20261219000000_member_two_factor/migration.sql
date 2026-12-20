-- 2FA TOTP sur l'auth membre (plugin two-factor Better Auth).
-- Le flag vit sur User ; le secret reste dans la table partagée TwoFactor.
ALTER TABLE "User" ADD COLUMN "twoFactorEnabled" BOOLEAN NOT NULL DEFAULT false;

-- `TwoFactor.userId` référence désormais le User membre, sans FK
-- (l'instance admin nominative est supprimée ; d'éventuelles lignes
-- historiques restent lisibles mais inertes).
ALTER TABLE "TwoFactor" DROP CONSTRAINT "TwoFactor_userId_fkey";
