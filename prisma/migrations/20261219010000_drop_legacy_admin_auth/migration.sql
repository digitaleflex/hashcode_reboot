-- Suppression des tables de l'ancienne auth admin nominative (#286).
--
-- GARDE-FOU : la migration échoue si l'une des tables contient encore des
-- lignes. Aucune donnée n'est supprimée silencieusement : il faut d'abord
-- vérifier/archiver le contenu, puis relancer.
--
-- La table "TwoFactor" est CONSERVÉE : elle sert désormais à la 2FA des
-- membres (User), et sa FK vers AdminUser a déjà été retirée.

DO $$
DECLARE
  n_user         bigint;
  n_session      bigint;
  n_account      bigint;
  n_verification bigint;
  n_invitation   bigint;
  n_key          bigint;
BEGIN
  SELECT count(*) INTO n_user         FROM "AdminUser";
  SELECT count(*) INTO n_session      FROM "AdminSession";
  SELECT count(*) INTO n_account      FROM "AdminAccount";
  SELECT count(*) INTO n_verification FROM "AdminVerification";
  SELECT count(*) INTO n_invitation   FROM "AdminInvitation";
  SELECT count(*) INTO n_key          FROM "AdminKey";

  IF n_user + n_session + n_account + n_verification + n_invitation + n_key > 0 THEN
    RAISE EXCEPTION
      'Suppression legacy annulée : AdminUser=%, AdminSession=%, AdminAccount=%, AdminVerification=%, AdminInvitation=%, AdminKey=%',
      n_user, n_session, n_account, n_verification, n_invitation, n_key;
  END IF;
END $$;

DROP TABLE "AdminSession";
DROP TABLE "AdminAccount";
DROP TABLE "AdminVerification";
DROP TABLE "AdminInvitation";
DROP TABLE "AdminKey";
DROP TABLE "AdminUser";
