import { test, expect } from '@playwright/test';
test('match centre renders live data and answers a grounded question',async({page})=>{
  await page.goto('/');
  await expect(page.getByRole('heading',{name:'Live match centre'})).toBeVisible();
  await expect(page.getByText('Connected',{exact:true})).toBeVisible();
  await page.getByLabel('Your question').fill('What is the current run rate?');
  await page.getByRole('button',{name:'Ask match'}).click();
  await expect(page.getByRole('status')).toBeVisible();
});
