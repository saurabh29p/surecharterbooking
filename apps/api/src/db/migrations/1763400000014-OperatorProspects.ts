import type { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Operator prospects (e.g. imported from DGCA's list of NSOP permit holders):
 * office city and state for filtering, the permit validity as printed in the DGCA list (kept apart
 * from the verified NSOP document's expiry, which alone counts for quoting), and where you are
 * in contacting them.
 */
export class OperatorProspects1763400000014 implements MigrationInterface {
  name = 'OperatorProspects1763400000014';

  async up(q: QueryRunner): Promise<void> {
    await q.query(`ALTER TABLE operator
      ADD COLUMN city text,
      ADD COLUMN state text,
      ADD COLUMN dgca_list_valid_until date,
      ADD COLUMN dgca_list_checked_on date,
      ADD COLUMN outreach text NOT NULL DEFAULT 'NOT_CONTACTED'
        CHECK (outreach IN ('NOT_CONTACTED', 'CONTACTED', 'INTERESTED', 'NOT_INTERESTED')),
      ADD COLUMN last_contacted_on date`);
    await q.query(`CREATE INDEX operator_city_idx ON operator (lower(city))`);
  }

  async down(q: QueryRunner): Promise<void> {
    await q.query(`DROP INDEX operator_city_idx`);
    await q.query(`ALTER TABLE operator
      DROP COLUMN last_contacted_on,
      DROP COLUMN outreach,
      DROP COLUMN dgca_list_checked_on,
      DROP COLUMN dgca_list_valid_until,
      DROP COLUMN state,
      DROP COLUMN city`);
  }
}
