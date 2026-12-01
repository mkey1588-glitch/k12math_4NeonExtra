import { expect, test, type Locator } from '@playwright/test';

async function setRangeValue(locator: Locator, value: number) {
  await locator.evaluate((el, val) => {
    const input = el as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value')?.set;
    setter?.call(input, String(val));
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.dispatchEvent(new Event('change', { bubbles: true }));
  }, value);
}

test.describe('LUMINA K-12 Maintenance Regressions (P0 + P1 + AC1–AC5)', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      // Only clear if test hasn't opted into pre-seeded state via window flag
      if (!window.sessionStorage.getItem('lumina_keep_storage')) {
        window.localStorage.clear();
        window.sessionStorage.setItem('lumina_keep_storage', '1');
      }
    });
  });

  test('AC1: fresh learner profile is empty; skipped builder + 3 wrong answers awards 0 stars, 0 XP, persists across reload, and leaves prerequisite gates closed', async ({
    page,
  }) => {
    await page.goto('/');

    // Fresh normal profile shows 0/117 stars and 0 XP in HUD
    await expect(page.getByTestId('hud-stars')).toContainText('0/117');
    await expect(page.getByTestId('hud-xp')).toContainText('0 XP');

    // Verify Mastery & Insights dashboard starts strictly zeroed
    await page.getByRole('button', { name: 'Mastery & Insights' }).click();
    await expect(page.getByTestId('dashboard-stars')).toHaveText('0');
    await expect(page.getByTestId('dashboard-mastered')).toHaveText('0');
    await expect(page.getByTestId('dashboard-attempts')).toHaveText('0');
    await expect(page.getByTestId('dashboard-badges')).toHaveText('0');
    await expect(page.getByTestId('dashboard-xp')).toContainText('0 XP Total');

    // Open K–12 Curriculum -> Riemann Integrals, Volumes & Fundamental Theorem -> Game Challenge
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    // Skip builder, deliberately submit wrong answers: 10 meters, 12, and 0
    await page.getByRole('button', { name: 'Skip to Missions' }).click();
    await page.getByRole('button', { name: /10 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();

    await page.getByRole('button', { name: /A\s*12|12$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();

    await page.getByRole('button', { name: /A\s*0|0$/ }).first().click();
    await page.getByRole('button', { name: /Review Challenge Results|Claim Mastery Stars/i }).click();

    // Result panel proves zero mastery, zero mastery XP, zero practice XP, skipped builder
    await expect(page.getByTestId('result-builder-status')).toContainText('Skipped');
    await expect(page.getByTestId('result-mission-count')).toContainText('0 / 3');
    await expect(page.getByTestId('result-score')).toHaveText('0');
    await expect(page.getByTestId('result-stars')).toHaveText('0 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('0/117');
    await expect(page.getByTestId('hud-xp')).toContainText('0 XP');

    // Reload and verify persistence + prerequisite gates remain closed in Campaign Path
    await page.reload();
    await expect(page.getByTestId('hud-stars')).toContainText('0/117');
    await expect(page.getByTestId('hud-xp')).toContainText('0 XP');

    await page.getByRole('button', { name: /Open Explorer Mode/i }).click();
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await expect(page.locator('[data-concept-id="k-joining-separating"]')).toHaveAttribute(
      'data-unlocked',
      'false'
    );
    await expect(page.locator('[data-concept-id="g12-integrals-ftc"]')).toHaveAttribute(
      'data-unlocked',
      'false'
    );
  });

  test('AC2: intermediate, maximum, and repeat submissions award exact mastery without duplicate bonuses; demo profile stays isolated', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    // 1. Intermediate score: skip builder + 2 correct missions (25 meters, 16) + 1 wrong (0) -> Score 275, 1/3 star, 115 Mastery XP
    await page.getByRole('button', { name: 'Skip to Missions' }).click();
    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /A\s*0|0$/ }).first().click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();

    await expect(page.getByTestId('result-score')).toHaveText('275');
    await expect(page.getByTestId('result-stars')).toHaveText('1 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+115 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('115 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('1/117');

    // 2. Repeat the exact same intermediate evidence -> +0 Mastery XP (no duplicate first-completion bonus!)
    await page.getByRole('button', { name: /Replay Standard Challenge/i }).click();
    await page.getByRole('button', { name: 'Skip to Missions' }).click();
    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /A\s*0|0$/ }).first().click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();

    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('115 XP');

    // 3. Upgrade to documented maximum: independently solve builder (count = 8) + all 3 missions -> Score 675, 3/3 stars, total 300 XP (+185 delta)
    await page.getByRole('button', { name: /Replay Standard Challenge/i }).click();
    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await expect(page.getByTestId('count-builder-value')).toHaveText('8');
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();

    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /f\(x\) itself!/ }).click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();

    await expect(page.getByTestId('result-builder-status')).toContainText('Solved Unaided');
    await expect(page.getByTestId('result-score')).toHaveText('675');
    await expect(page.getByTestId('result-stars')).toHaveText('3 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+185 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('300 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('3/117');

    // 4. Verify assessed prerequisite gate behavior on a root concept (k-counting-subitizing -> k-joining-separating)
    await page.getByRole('button', { name: /Open Explorer Mode/i }).click();
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await expect(page.locator('[data-concept-id="k-joining-separating"]')).toHaveAttribute(
      'data-unlocked',
      'false'
    );
    await page.locator('[data-concept-id="k-counting-subitizing"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();
    await page.getByRole('button', { name: 'Skip to Missions' }).click();
    await page.getByRole('button', { name: /9 berries/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /Still 6 blocks/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /2 more/ }).click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();
    await expect(page.getByTestId('result-stars')).toHaveText('1 / 3');

    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await expect(page.locator('[data-concept-id="k-joining-separating"]')).toHaveAttribute(
      'data-unlocked',
      'true'
    );

    // 5. Switch to isolated Demo Profile and back -> demo achievements never contaminate Learner Profile!
    await page.getByRole('button', { name: 'Open Sample Demo Profile' }).click();
    await expect(page.getByTestId('demo-profile-banner')).toBeVisible();
    await expect(page.getByTestId('hud-xp')).toContainText('360 XP');

    await page.getByRole('button', { name: 'Return to Learner Profile' }).click();
    await expect(page.getByTestId('demo-profile-banner')).toHaveCount(0);
    await expect(page.getByTestId('hud-xp')).toContainText('415 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('4/117');
  });

  test('Assisted vs. Unaided Mastery: hinted builder repro records assisted practice, persists across reload, upgrades via Fresh Alternative Challenge, and never repeats bonuses', async ({
    page,
  }) => {
    await page.goto('/');

    // Exact repro steps: K–12 Curriculum -> Riemann Integrals -> Game Challenge -> Hint Crystal -> 8 -> 25 meters, 16, f(x) itself!
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    await page.getByRole('button', { name: 'Hint Crystal' }).click();
    await expect(page.getByTestId('builder-hint-box')).toContainText('F(2) − F(0) = 2³ − 0³ = 8');
    await expect(page.getByTestId('builder-hint-box')).toContainText(/assisted practice/i);

    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await expect(page.getByTestId('count-builder-value')).toHaveText('8');
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();

    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /f\(x\) itself!/ }).click();
    await page.getByRole('button', { name: 'Review Challenge Results' }).click();

    // Verify assisted outcome is clearly separated from Independent Full Mastery (NOT 675, NOT 3★, NOT 300 Mastery XP!)
    await expect(page.getByTestId('result-outcome-badge')).toContainText(
      'Assisted Practice · Partial Mastery (2/3★)'
    );
    await expect(page.getByTestId('result-builder-status')).toContainText('Hint Crystal used');
    await expect(page.getByTestId('result-score')).toHaveText('525');
    await expect(page.getByTestId('result-score-breakdown')).toContainText('450 ind · 75 asst');
    await expect(page.getByTestId('result-stars')).toHaveText('2 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+180 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+15 XP');
    await expect(page.getByTestId('result-explanation')).toContainText(/Hint Crystal/i);
    await expect(page.getByTestId('result-explanation')).toContainText(
      /without the Independent Full-Mastery award/i
    );
    await expect(page.getByTestId('result-remaining')).toContainText(/Fresh Alternative Challenge/i);
    await expect(page.getByTestId('hud-xp')).toContainText('195 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('2/117');

    // Navigate away & reload -> assisted evidence persists in Mastery Dashboard and Concept Studio, and 3-Star Seal stays locked!
    await page.getByRole('button', { name: 'Mastery & Insights' }).click();
    await expect(page.locator('[data-badge-id="perfect-constellation"]')).toHaveAttribute(
      'data-badge-unlocked',
      'false'
    );
    await expect(page.locator('[data-evidence-concept="g12-integrals-ftc"]')).toContainText(
      'Builder Hint Crystal used'
    );

    await page.reload();
    await expect(page.getByTestId('hud-xp')).toContainText('195 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('2/117');

    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await expect(page.getByTestId('studio-evidence-badge')).toContainText('Builder Hint Crystal used');
    await page.getByRole('tab', { name: /Game Challenge/i }).click();
    await expect(page.getByTestId('persisted-evidence-summary')).toContainText(
      'Builder Hint Crystal used'
    );

    // Repeat the assisted Standard run -> +0 Mastery XP, +0 Practice XP (no repeated bonuses!)
    await page.getByRole('button', { name: 'Hint Crystal' }).click();
    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();
    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /f\(x\) itself!/ }).click();
    await page.getByRole('button', { name: 'Review Challenge Results' }).click();

    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('195 XP');

    // Launch Fresh Alternative Challenge -> solve new item (∫₀³ 3x² dx = 27) + 3 fresh missions cleanly unaided!
    await page.getByRole('button', { name: 'Try Fresh Alternative Challenge' }).click();
    await expect(page.getByTestId('fresh-variant-banner')).toBeVisible();
    await expect(page.getByTestId('challenge-variant-badge')).toHaveText(
      'Fresh Alternative Challenge'
    );

    await page.getByRole('button', { name: 'Add 10', exact: true }).click();
    await page.getByRole('button', { name: 'Add 10', exact: true }).click();
    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await expect(page.getByTestId('count-builder-value')).toHaveText('27');
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();

    await page.getByRole('button', { name: /16 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*9|9$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /C\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();

    // Earns exact Independent Full Mastery (+120 incremental Mastery XP -> 300 Mastery XP + 15 Practice XP = 315 XP total)
    await expect(page.getByTestId('result-outcome-badge')).toContainText(
      'Independent Full Mastery (3/3★)'
    );
    await expect(page.getByTestId('result-score')).toHaveText('675');
    await expect(page.getByTestId('result-stars')).toHaveText('3 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+120 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('result-independent-status')).toContainText('+45 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('315 XP');
    await expect(page.getByTestId('hud-stars')).toContainText('3/117');

    // Repeat the Fresh 4/4 run -> +0 Mastery XP, +0 Practice XP (neither bonus repeats!)
    await page.getByRole('button', { name: 'Replay Challenge' }).click();
    await page.getByRole('button', { name: 'Add 10', exact: true }).click();
    await page.getByRole('button', { name: 'Add 10', exact: true }).click();
    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();
    await page.getByRole('button', { name: /16 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /B\s*9|9$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /C\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Claim Mastery Stars' }).click();

    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+0 XP');
    await expect(page.getByTestId('hud-xp')).toContainText('315 XP');

    // Verify 3-Star Independent Mastery badge is now unlocked and Mastery/Practice split is exact
    await page.getByRole('button', { name: 'Mastery & Insights' }).click();
    await expect(page.locator('[data-badge-id="perfect-constellation"]')).toHaveAttribute(
      'data-badge-unlocked',
      'true'
    );
    await expect(page.getByTestId('dashboard-xp')).toContainText(
      '315 XP Total (300 Mastery · 15 Practice)'
    );
  });

  test('Mission hint and previously corrected builder remain represented after navigation and reload', async ({
    page,
  }) => {
    await page.goto('/');

    // 1. Clean builder + 1 hinted mission + 2 unaided missions on g12-integrals-ftc
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    await page.getByRole('button', { name: 'Add 5', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Add 1', exact: true }).click();
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();

    // Ask Mentor for a Hint on Mission 1
    await page.getByRole('button', { name: 'Ask Mentor for a Hint' }).click();
    await expect(page.getByTestId('mission-hint-box')).toContainText(/assisted practice/i);
    await page.getByRole('button', { name: /25 meters/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();

    await page.getByRole('button', { name: /B\s*16|16$/ }).first().click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /f\(x\) itself!/ }).click();
    await page.getByRole('button', { name: 'Review Challenge Results' }).click();

    await expect(page.getByTestId('result-score')).toHaveText('475');
    await expect(page.getByTestId('result-stars')).toHaveText('2 / 3');
    await expect(page.getByTestId('result-mastery-xp')).toHaveText('+175 XP');
    await expect(page.getByTestId('result-practice-xp')).toHaveText('+15 XP');
    await expect(page.getByTestId('result-assistance-tags')).toContainText(
      'Mission hints used: 1/3'
    );

    // 2. Previously corrected builder (1/6 wrong -> 2/3 wrong unit -> 4/6 correct) + 3 unhinted missions on g4-equivalent-fractions
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g4-equivalent-fractions"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    const numSlider = page.getByLabel(/Numerator/i);
    const denSlider = page.getByLabel(/Denominator/i);

    await page.getByRole('button', { name: 'Lock In & Check!' }).click(); // 1/6 wrong
    await expect(page.getByTestId('builder-feedback')).toHaveAttribute(
      'data-feedback-status',
      'incorrect_value'
    );

    await setRangeValue(denSlider, 3);
    await setRangeValue(numSlider, 2);
    await page.getByRole('button', { name: 'Lock In & Check!' }).click(); // 2/3 wrong unit
    await expect(page.getByTestId('builder-feedback')).toHaveAttribute(
      'data-feedback-status',
      'equivalent_wrong_unit'
    );

    await setRangeValue(denSlider, 6);
    await setRangeValue(numSlider, 4);
    await page.getByRole('button', { name: 'Lock In & Check!' }).click(); // 4/6 corrected!
    await expect(page.getByTestId('builder-feedback')).toHaveAttribute(
      'data-feedback-status',
      'correct'
    );
    await page.getByRole('button', { name: /Continue to Real-World Missions/i }).click();

    await page.getByRole('button', { name: /5\/8 is greater/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /55\/100/ }).click();
    await page.getByRole('button', { name: 'Next Mission' }).click();
    await page.getByRole('button', { name: /3\/4/ }).click();
    await page.getByRole('button', { name: 'Review Challenge Results' }).click();

    await expect(page.getByTestId('result-score')).toHaveText('525');
    await expect(page.getByTestId('result-stars')).toHaveText('2 / 3');
    await expect(page.getByTestId('result-assistance-tags')).toContainText(
      'Builder corrected after 2 prior checks (first try: 1/6)'
    );

    // 3. Reload page and confirm BOTH mission hint and builder correction remain represented!
    await page.reload();

    await page.getByRole('button', { name: 'Mastery & Insights' }).click();
    await expect(page.locator('[data-badge-id="perfect-constellation"]')).toHaveAttribute(
      'data-badge-unlocked',
      'false'
    );
    await expect(page.locator('[data-evidence-concept="g12-integrals-ftc"]')).toContainText(
      'Mission hints used: 1/3'
    );
    await expect(page.locator('[data-evidence-concept="g4-equivalent-fractions"]')).toContainText(
      'Builder corrected after 2 prior checks (first try: 1/6)'
    );

    // Open each studio and verify persisted evidence banner inside Game Challenge
    await page.locator('[data-evidence-concept="g4-equivalent-fractions"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();
    await expect(page.getByTestId('persisted-evidence-summary')).toContainText(
      'Builder corrected after 2 prior checks (first try: 1/6)'
    );

    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();
    await expect(page.getByTestId('persisted-evidence-summary')).toContainText(
      'Mission hints used: 1/3'
    );
  });

  test('AC3: fraction builder names controls, exposes sixths unit, rejects 1/6, distinguishes 2/3 wrong unit, and accepts 4/6', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g4-equivalent-fractions"]').click();
    await page.getByRole('tab', { name: /Game Challenge/i }).click();

    // Requested unit explicitly exposed
    await expect(page.getByTestId('fraction-requested-unit')).toContainText(/sixths/i);
    await expect(page.getByTestId('fraction-requested-unit')).toContainText('denominator = 6');

    const numSlider = page.getByLabel(/Numerator/i);
    const denSlider = page.getByLabel(/Denominator/i);
    await expect(numSlider).toBeVisible();
    await expect(denSlider).toBeVisible();

    // 1. Initial 1/6 -> rejected as incorrect value with actionable alert
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    const feedback = page.getByTestId('builder-feedback');
    await expect(feedback).toHaveAttribute('role', 'alert');
    await expect(feedback).toHaveAttribute('data-feedback-status', 'incorrect_value');
    await expect(feedback).toContainText(/1\/6/);
    await expect(feedback).toContainText(/sixths/i);

    // 2. Equivalent value written in another unit (2/3) -> distinctly flagged as equivalent_wrong_unit!
    await setRangeValue(denSlider, 3);
    await setRangeValue(numSlider, 2);
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await expect(feedback).toHaveAttribute('data-feedback-status', 'equivalent_wrong_unit');
    await expect(feedback).toContainText(/equivalent/i);
    await expect(feedback).toContainText(/sixths/i);

    // 3. Exact match 4/6 -> accepted with equivalence relationship explanation!
    await setRangeValue(denSlider, 6);
    await setRangeValue(numSlider, 4);
    await page.getByRole('button', { name: 'Lock In & Check!' }).click();
    await expect(feedback).toHaveAttribute('data-feedback-status', 'correct');
    await expect(feedback).toContainText('2/3');
    await expect(feedback).toContainText('4/6');
    await expect(feedback).toContainText(/sixths/i);
  });

  test('AC4: integration studio reaches n=4 and n=64, computes exact 4.9500 at b=3 with decreasing error, and handles b=0 cleanly', async ({
    page,
  }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    await page.locator('[data-concept-id="g12-integrals-ftc"]').click();
    await page.getByRole('tab', { name: /2D Motion Studio/i }).click();

    // Pause motion
    await page.getByRole('button', { name: /Pause Motion/i }).click();

    const timeline = page.getByLabel('Timeline Scrubber');
    const subintervals = page.getByLabel('Subintervals (N)');
    const upperBound = page.getByLabel('Upper Bound (b)');

    await expect(timeline).toBeVisible();
    await expect(subintervals).toBeVisible();
    await expect(upperBound).toBeVisible();

    // Move Timeline Scrubber to start (0 -> n = 4) and end (1 -> n = 64)
    await setRangeValue(timeline, 0);
    await expect(page.getByTestId('integral-rule')).toContainText('Midpoint Rule (n = 4)');
    await expect(page.getByTestId('integral-interval')).toHaveText('[0, 3.00]');
    await expect(page.getByTestId('integral-exact')).toHaveText('4.9500');
    const errN4 = parseFloat((await page.getByTestId('integral-error').textContent()) ?? '99');

    await setRangeValue(timeline, 1);
    await expect(page.getByTestId('integral-rule')).toContainText('Midpoint Rule (n = 64)');
    await expect(page.getByTestId('integral-exact')).toHaveText('4.9500');
    const errN64 = parseFloat((await page.getByTestId('integral-error').textContent()) ?? '99');
    expect(errN64).toBeLessThan(errN4);
    expect(errN64).toBeLessThan(0.001);

    // Direct N slider observably changes chart & readout
    await setRangeValue(subintervals, 16);
    await expect(page.getByTestId('integral-rule')).toContainText('n = 16');
    const errN16 = parseFloat((await page.getByTestId('integral-error').textContent()) ?? '99');
    expect(errN16).toBeLessThan(errN4);
    expect(errN16).toBeGreaterThan(errN64);

    // Zero-width interval b = 0: exact & approximation are 0.0000 and plot stays defined without NaN
    await setRangeValue(upperBound, 0);
    await expect(page.getByTestId('integral-interval')).toHaveText('[0, 0.00]');
    await expect(page.getByTestId('integral-approx')).toHaveText('0.0000');
    await expect(page.getByTestId('integral-exact')).toHaveText('0.0000');
    await expect(page.getByTestId('integral-error')).toHaveText('0.0000');
    const svgHtml = await page.locator('svg[role="img"]').first().innerHTML();
    expect(svgHtml).not.toContain('NaN');
  });

  test('AC5: at 390x844 mobile viewport, navigation preserves accessible names and nav, fraction, challenge result, and integration controls are keyboard operable', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    // All four navigation buttons keep their exact accessible names at 390×844!
    for (const navName of [
      '3D Galaxy',
      'Dependency Atlas',
      'K–12 Curriculum',
      'Mastery & Insights',
    ]) {
      await expect(page.getByRole('button', { name: navName })).toBeVisible();
    }

    // Keyboard-operate navigation to K–12 Curriculum
    const curriculumBtn = page.getByRole('button', { name: 'K–12 Curriculum' });
    await curriculumBtn.focus();
    await page.keyboard.press('Enter');

    // Keyboard-open Grade 4 Equivalent Fractions and test keyboard fraction correction!
    const fracCard = page.locator('[data-concept-id="g4-equivalent-fractions"]');
    await fracCard.focus();
    await page.keyboard.press('Enter');

    const challengeTab = page.getByRole('tab', { name: /Game Challenge/i });
    await challengeTab.focus();
    await page.keyboard.press('Enter');

    const numSlider = page.getByLabel(/Numerator/i);
    await numSlider.focus();
    // Initial is 1/6 -> press ArrowRight 3 times -> 4/6!
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('fraction-current-readout')).toContainText('4/6');

    const checkBtn = page.getByRole('button', { name: 'Lock In & Check!' });
    await checkBtn.focus();
    await page.keyboard.press('Enter');
    await expect(page.getByTestId('builder-feedback')).toHaveAttribute(
      'data-feedback-status',
      'correct'
    );

    // Keyboard-finish missions to verify challenge result keyboard operability
    const contBtn = page.getByRole('button', { name: /Continue to Real-World Missions/i });
    await contBtn.focus();
    await page.keyboard.press('Enter');

    for (const answerPattern of [/5\/8 is greater/, /55\/100/, /3\/4/]) {
      const opt = page.getByRole('button', { name: answerPattern });
      await opt.focus();
      await page.keyboard.press('Enter');
      const nextBtn = page.getByRole('button', {
        name: /Next Mission|Claim Mastery Stars|Review Challenge Results/i,
      });
      await nextBtn.focus();
      await page.keyboard.press('Enter');
    }

    await expect(page.getByTestId('challenge-result-panel')).toBeVisible();
    await expect(page.getByTestId('result-stars')).toHaveText('3 / 3');
    const replayBtn = page.getByRole('button', { name: /Replay Challenge/i });
    await replayBtn.focus();
    await expect(replayBtn).toBeFocused();

    // Navigate via keyboard to Capstone Integration Studio at 390×844 and keyboard-operate N & b sliders
    await curriculumBtn.focus();
    await page.keyboard.press('Enter');
    const calcCard = page.locator('[data-concept-id="g12-integrals-ftc"]');
    await calcCard.focus();
    await page.keyboard.press('Enter');

    const motionTab = page.getByRole('tab', { name: /2D Motion Studio/i });
    await motionTab.focus();
    await page.keyboard.press('Enter');

    const pauseBtn = page.getByRole('button', { name: /Pause Motion/i });
    await pauseBtn.focus();
    await page.keyboard.press('Enter');

    const nSlider = page.getByLabel('Subintervals (N)');
    await nSlider.focus();
    await page.keyboard.press('End');
    await expect(page.getByTestId('integral-rule')).toContainText('n = 64');
    await page.keyboard.press('Home');
    await expect(page.getByTestId('integral-rule')).toContainText('n = 4');

    const bSlider = page.getByLabel('Upper Bound (b)');
    await bSlider.focus();
    await page.keyboard.press('Home');
    await expect(page.getByTestId('integral-exact')).toHaveText('0.0000');
  });

  test('P0 migration regression: legacy v1 localStorage upgrades safely in browser', async ({
    page,
  }) => {
    await page.addInitScript(() => {
      window.localStorage.clear();
      window.localStorage.setItem(
        'lumina_k12_math_progress_v1',
        JSON.stringify({
          xp: 500,
          streakDays: 2,
          explorerMode: false,
          muted: false,
          concepts: {
            // Untouched v1 tutorial seed -> stripped
            'k-counting-subitizing': {
              completedLenses: ['concrete'],
              explored3D: false,
              explored2D: false,
              stars: 1,
              bestScore: 100,
              attempts: 1,
            },
            // Zero-evidence v1 completion -> downgraded to 0 stars
            'g12-integrals-ftc': {
              completedLenses: [],
              explored3D: false,
              explored2D: false,
              stars: 1,
              bestScore: 0,
              attempts: 1,
              lastPlayedAt: 1796060900000,
            },
            // Genuine earned star -> preserved!
            'g3-fractions-unit': {
              completedLenses: ['concrete'],
              explored3D: false,
              explored2D: false,
              stars: 1,
              bestScore: 300,
              attempts: 1,
              lastPlayedAt: 1796060905000,
            },
          },
          unlockedBadges: ['first-spark'],
        })
      );
      window.sessionStorage.setItem('lumina_keep_storage', '1');
    });

    await page.goto('/');
    // Only the 1 genuine star on g3-fractions-unit survives migration (seeded counting & 0-score integrals stripped!)
    await expect(page.getByTestId('hud-stars')).toContainText('1/117');
    await page.getByRole('button', { name: 'K–12 Curriculum' }).click();
    // g4-equivalent-fractions (requires g3-fractions-unit) is UNLOCKED in Campaign Mode!
    await expect(page.locator('[data-concept-id="g4-equivalent-fractions"]')).toHaveAttribute(
      'data-unlocked',
      'true'
    );
    // k-joining-separating (requires k-counting-subitizing) is LOCKED because seeded seed was stripped!
    await expect(page.locator('[data-concept-id="k-joining-separating"]')).toHaveAttribute(
      'data-unlocked',
      'false'
    );
  });
});
