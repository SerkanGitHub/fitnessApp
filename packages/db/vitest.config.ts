import { defineConfig } from 'vitest/config';

export default defineConfig({
	test: {
		globals: true,
		testTimeout: 30_000,
		hookTimeout: 30_000,
		// Run test files sequentially — they share the same database and use TRUNCATE between suites
		fileParallelism: false
	}
});
