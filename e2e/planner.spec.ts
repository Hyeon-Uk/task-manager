import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  // 매 테스트 전 localStorage 초기화 — 브라우저 모드 mockShim 영속 데이터 격리
  await page.addInitScript(() => {
    try {
      localStorage.clear();
    } catch {
      /* ignore */
    }
  });
  await page.goto("/");
  page.on("dialog", (d) => {
    void d.accept();
  });
});

test("새 할 일을 추가하면 목록에 즉시 표시된다", async ({ page }) => {
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[data-testid="title-input"]', "테스트 할 일");
  await page.fill('[data-testid="priority-input"]', "7");
  await page.click('[data-testid="submit-btn"]');

  await expect(page.locator('[data-testid="task-row"]')).toHaveCount(1);
  await expect(page.locator('[data-testid="task-title"]')).toContainText(
    "테스트 할 일",
  );
  await expect(page.locator('[data-testid="priority-badge"]')).toHaveText("P7");
});

test("새로고침해도 데이터가 유지된다 (영속성)", async ({ page }) => {
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[data-testid="title-input"]', "영속성 검증");
  await page.click('[data-testid="submit-btn"]');
  await expect(page.locator('[data-testid="task-title"]')).toContainText(
    "영속성 검증",
  );

  await page.reload();
  await expect(page.locator('[data-testid="task-title"]')).toContainText(
    "영속성 검증",
  );
});

test("우선순위 정렬 시 낮은 값(=높은 우선순위)이 먼저 보인다", async ({ page }) => {
  const fixtures: Array<{ title: string; priority: number }> = [
    { title: "알파", priority: 50 },
    { title: "베타", priority: 10 },
    { title: "감마", priority: 90 },
  ];
  for (const f of fixtures) {
    await page.click('[data-testid="add-task-btn"]');
    await page.fill('[data-testid="title-input"]', f.title);
    await page.fill('[data-testid="priority-input"]', String(f.priority));
    await page.click('[data-testid="submit-btn"]');
  }

  await page.selectOption('[data-testid="sort-select"]', "priority");
  const titles = await page.locator('[data-testid="task-title"]').allInnerTexts();
  expect(titles[0]).toContain("베타");
  expect(titles[1]).toContain("알파");
  expect(titles[2]).toContain("감마");
});

test("이름순 정렬은 알파벳/한글 순으로 정렬된다", async ({ page }) => {
  for (const t of ["감마", "베타", "알파"]) {
    await page.click('[data-testid="add-task-btn"]');
    await page.fill('[data-testid="title-input"]', t);
    await page.click('[data-testid="submit-btn"]');
  }
  await page.selectOption('[data-testid="sort-select"]', "name");
  const titles = await page.locator('[data-testid="task-title"]').allInnerTexts();
  expect(titles[0]).toContain("감마");
  expect(titles[1]).toContain("베타");
  expect(titles[2]).toContain("알파");
});

test("편집으로 제목과 우선순위를 변경할 수 있다", async ({ page }) => {
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[data-testid="title-input"]', "원본 제목");
  await page.fill('[data-testid="priority-input"]', "50");
  await page.click('[data-testid="submit-btn"]');

  await page.click('[data-testid="task-edit-btn"]');
  await page.fill('[data-testid="title-input"]', "수정된 제목");
  await page.fill('[data-testid="priority-input"]', "3");
  await page.click('[data-testid="submit-btn"]');

  await expect(page.locator('[data-testid="task-title"]')).toContainText(
    "수정된 제목",
  );
  await expect(page.locator('[data-testid="priority-badge"]')).toHaveText("P3");
});

test("스텝을 추가하고 완료 토글할 수 있다", async ({ page }) => {
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[data-testid="title-input"]', "스텝 테스트");
  await page.click('[data-testid="submit-btn"]');

  // 펼치기
  await page.click('[data-testid="task-title"]');
  await page.fill('[data-testid="step-input"]', "첫 번째 스텝");
  await page.click('[data-testid="step-add-btn"]');

  await expect(page.locator('[data-testid="step-row"]')).toHaveCount(1);
  await page.locator('[data-testid="step-checkbox"]').first().click();
  await expect(page.locator('[data-testid="step-row"]').first()).toHaveClass(
    /completed/,
  );
});

test("삭제 버튼은 confirm 후 항목을 제거한다", async ({ page }) => {
  await page.click('[data-testid="add-task-btn"]');
  await page.fill('[data-testid="title-input"]', "삭제 대상");
  await page.click('[data-testid="submit-btn"]');
  await expect(page.locator('[data-testid="task-row"]')).toHaveCount(1);

  await page.click('[data-testid="task-delete-btn"]');
  await expect(page.locator('[data-testid="task-row"]')).toHaveCount(0);
});
