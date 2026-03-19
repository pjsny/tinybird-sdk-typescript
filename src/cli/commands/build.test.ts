import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { runBuild } from "./build.js";

// Mock all dependencies
vi.mock("../config.js", () => ({
  loadConfigAsync: vi.fn(),
  LOCAL_BASE_URL: "http://localhost:7181",
}));

vi.mock("../../generator/index.js", () => ({
  buildFromInclude: vi.fn(),
}));

vi.mock("../../api/build.js", () => ({
  buildToTinybird: vi.fn(),
}));

vi.mock("../../api/branches.js", () => ({
  getOrCreateBranch: vi.fn(),
}));

vi.mock("../../api/local.js", () => ({
  getLocalTokens: vi.fn(),
  getOrCreateLocalWorkspace: vi.fn(),
  getLocalWorkspaceName: vi.fn(),
  LocalNotRunningError: class LocalNotRunningError extends Error {},
}));

vi.mock("../../api/workspaces.js", () => ({
  getWorkspace: vi.fn(),
}));

vi.mock("../../api/dashboard.js", () => ({
  getBranchDashboardUrl: vi.fn(),
  getLocalDashboardUrl: vi.fn(),
}));

vi.mock("../git.js", () => ({
  sanitizeBranchName: vi.fn((name: string) =>
    name
      .replace(/[^a-zA-Z0-9_]/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_|_$/g, "")
  ),
}));

describe("Build Command", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.resetAllMocks();
  });

  describe("devModeOverride", () => {
    it("uses local mode when devModeOverride is 'local'", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getLocalTokens, getOrCreateLocalWorkspace, getLocalWorkspaceName } = await import("../../api/local.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getLocalDashboardUrl } = await import("../../api/dashboard.js");

      // Config has devMode: "branch" but we override with "local"
      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "branch", // Config says branch
        cwd: "/test",
        gitBranch: "feature-test",
        tinybirdBranch: "feature_test",
        isMainBranch: false,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: {
          datasources: [],
          pipes: [],
          connections: [],
        },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: {
          datasourceCount: 0,
          pipeCount: 0,
          connectionCount: 0,
        },
      });

      vi.mocked(getLocalTokens).mockResolvedValue({
        admin_token: "admin-token",
        user_token: "user-token",
        workspace_admin_token: "workspace-admin-token",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getLocalWorkspaceName).mockReturnValue("feature_test_workspace");

      vi.mocked(getOrCreateLocalWorkspace).mockResolvedValue({
        workspace: { id: "local-ws-id", name: "feature_test_workspace", token: "local-token" },
        wasCreated: false,
      });

      vi.mocked(getLocalDashboardUrl).mockReturnValue("http://localhost:7181/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({
        devModeOverride: "local", // Override to local
      });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.isLocal).toBe(true);
      // Verify local APIs were called
      expect(getLocalTokens).toHaveBeenCalled();
      expect(getOrCreateLocalWorkspace).toHaveBeenCalled();
      // Verify buildToTinybird was called with local URL
      expect(buildToTinybird).toHaveBeenCalledWith(
        expect.objectContaining({
          baseUrl: "http://localhost:7181",
        }),
        expect.anything()
      );
    });

    it("uses branch mode when devModeOverride is 'branch'", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getOrCreateBranch } = await import("../../api/branches.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getBranchDashboardUrl } = await import("../../api/dashboard.js");

      // Config has devMode: "local" but we override with "branch"
      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "local", // Config says local
        cwd: "/test",
        gitBranch: "feature-test",
        tinybirdBranch: "feature_test",
        isMainBranch: false,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: {
          datasources: [],
          pipes: [],
          connections: [],
        },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: {
          datasourceCount: 0,
          pipeCount: 0,
          connectionCount: 0,
        },
      });

      vi.mocked(getOrCreateBranch).mockResolvedValue({
        id: "branch-id",
        name: "feature_test",
        token: "branch-token",
        wasCreated: false,
        created_at: "2024-01-01",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getBranchDashboardUrl).mockReturnValue("https://app.tinybird.co/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({
        devModeOverride: "branch", // Override to branch
      });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.isLocal).toBe(false);
      // Verify branch APIs were called
      expect(getOrCreateBranch).toHaveBeenCalled();
      // Verify buildToTinybird was called with cloud URL
      expect(buildToTinybird).toHaveBeenCalledWith(
        expect.objectContaining({
          baseUrl: "https://api.tinybird.co",
        }),
        expect.anything()
      );
    });

    it("uses config devMode when no override is provided", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getLocalTokens, getOrCreateLocalWorkspace, getLocalWorkspaceName } = await import("../../api/local.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getLocalDashboardUrl } = await import("../../api/dashboard.js");

      // Config has devMode: "local" and no override
      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "local", // Config says local
        cwd: "/test",
        gitBranch: "feature-test",
        tinybirdBranch: "feature_test",
        isMainBranch: false,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: {
          datasources: [],
          pipes: [],
          connections: [],
        },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: {
          datasourceCount: 0,
          pipeCount: 0,
          connectionCount: 0,
        },
      });

      vi.mocked(getLocalTokens).mockResolvedValue({
        admin_token: "admin-token",
        user_token: "user-token",
        workspace_admin_token: "workspace-admin-token",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getLocalWorkspaceName).mockReturnValue("feature_test_workspace");

      vi.mocked(getOrCreateLocalWorkspace).mockResolvedValue({
        workspace: { id: "local-ws-id", name: "feature_test_workspace", token: "local-token" },
        wasCreated: false,
      });

      vi.mocked(getLocalDashboardUrl).mockReturnValue("http://localhost:7181/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({
        // No devModeOverride - should use config's devMode: "local"
      });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.isLocal).toBe(true);
      // Verify local APIs were called (because config says local)
      expect(getLocalTokens).toHaveBeenCalled();
    });
  });

  describe("name override", () => {
    it("uses --name as the branch name in cloud mode", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getOrCreateBranch } = await import("../../api/branches.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getBranchDashboardUrl } = await import("../../api/dashboard.js");

      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "branch",
        cwd: "/test",
        gitBranch: "feature-test",
        tinybirdBranch: "feature_test",
        isMainBranch: false,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: { datasources: [], pipes: [], connections: [] },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: { datasourceCount: 0, pipeCount: 0, connectionCount: 0 },
      });

      vi.mocked(getOrCreateBranch).mockResolvedValue({
        id: "branch-id",
        name: "my_custom_branch",
        token: "branch-token",
        wasCreated: true,
        created_at: "2024-01-01",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getBranchDashboardUrl).mockReturnValue("https://app.tinybird.co/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({ name: "my-custom-branch" });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.tinybirdBranch).toBe("my_custom_branch");
      expect(getOrCreateBranch).toHaveBeenCalledWith(
        expect.objectContaining({ token: "p.test-token" }),
        "my_custom_branch"
      );
    });

    it("allows building from main branch when --name is provided", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getOrCreateBranch } = await import("../../api/branches.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getBranchDashboardUrl } = await import("../../api/dashboard.js");

      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "branch",
        cwd: "/test",
        gitBranch: "main",
        tinybirdBranch: null,
        isMainBranch: true,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: { datasources: [], pipes: [], connections: [] },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: { datasourceCount: 0, pipeCount: 0, connectionCount: 0 },
      });

      vi.mocked(getOrCreateBranch).mockResolvedValue({
        id: "branch-id",
        name: "my_preview",
        token: "branch-token",
        wasCreated: true,
        created_at: "2024-01-01",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getBranchDashboardUrl).mockReturnValue("https://app.tinybird.co/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({ name: "my_preview" });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.tinybirdBranch).toBe("my_preview");
      expect(getOrCreateBranch).toHaveBeenCalledWith(
        expect.anything(),
        "my_preview"
      );
    });

    it("still blocks main branch when --name is NOT provided", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");

      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "branch",
        cwd: "/test",
        gitBranch: "main",
        tinybirdBranch: null,
        isMainBranch: true,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: { datasources: [], pipes: [], connections: [] },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: { datasourceCount: 0, pipeCount: 0, connectionCount: 0 },
      });

      const result = await runBuild({});

      expect(result.success).toBe(false);
      expect(result.error).toContain("Cannot deploy to main workspace");
    });

    it("sanitizes --name with special characters", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getOrCreateBranch } = await import("../../api/branches.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getWorkspace } = await import("../../api/workspaces.js");
      const { getBranchDashboardUrl } = await import("../../api/dashboard.js");

      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "branch",
        cwd: "/test",
        gitBranch: "main",
        tinybirdBranch: null,
        isMainBranch: true,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: { datasources: [], pipes: [], connections: [] },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: { datasourceCount: 0, pipeCount: 0, connectionCount: 0 },
      });

      vi.mocked(getOrCreateBranch).mockResolvedValue({
        id: "branch-id",
        name: "feat_my_branch",
        token: "branch-token",
        wasCreated: true,
        created_at: "2024-01-01",
      });

      vi.mocked(getWorkspace).mockResolvedValue({
        id: "ws-id",
        name: "test-workspace",
        user_id: "user-id",
        user_email: "user@test.com",
        scope: "USER",
        main: null,
      });

      vi.mocked(getBranchDashboardUrl).mockReturnValue("https://app.tinybird.co/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({ name: "feat/my-branch" });

      expect(result.success).toBe(true);
      // "feat/my-branch" should be sanitized to "feat_my_branch"
      expect(getOrCreateBranch).toHaveBeenCalledWith(
        expect.anything(),
        "feat_my_branch"
      );
    });

    it("uses --name as workspace name in local mode", async () => {
      const { loadConfigAsync } = await import("../config.js");
      const { buildFromInclude } = await import("../../generator/index.js");
      const { getLocalTokens, getOrCreateLocalWorkspace, getLocalWorkspaceName } = await import("../../api/local.js");
      const { buildToTinybird } = await import("../../api/build.js");
      const { getLocalDashboardUrl } = await import("../../api/dashboard.js");

      vi.mocked(loadConfigAsync).mockResolvedValue({
        include: ["test.ts"],
        token: "p.test-token",
        baseUrl: "https://api.tinybird.co",
        configPath: "/test/tinybird.config.json",
        devMode: "local",
        cwd: "/test",
        gitBranch: "main",
        tinybirdBranch: null,
        isMainBranch: true,
      });

      vi.mocked(buildFromInclude).mockResolvedValue({
        resources: { datasources: [], pipes: [], connections: [] },
        entities: {
          datasources: {},
          pipes: {},
          connections: {},
          rawDatasources: [],
          rawPipes: [],
          sourceFiles: [],
        },
        stats: { datasourceCount: 0, pipeCount: 0, connectionCount: 0 },
      });

      vi.mocked(getLocalTokens).mockResolvedValue({
        admin_token: "admin-token",
        user_token: "user-token",
        workspace_admin_token: "workspace-admin-token",
      });

      vi.mocked(getLocalWorkspaceName).mockReturnValue("my_preview_workspace");

      vi.mocked(getOrCreateLocalWorkspace).mockResolvedValue({
        workspace: { id: "local-ws-id", name: "my_preview_workspace", token: "local-token" },
        wasCreated: true,
      });

      vi.mocked(getLocalDashboardUrl).mockReturnValue("http://localhost:7181/dashboard");

      vi.mocked(buildToTinybird).mockResolvedValue({
        success: true,
        result: "success",
        datasourceCount: 0,
        pipeCount: 0,
        connectionCount: 0,
      });

      const result = await runBuild({
        name: "my-preview",
      });

      expect(result.success).toBe(true);
      expect(result.branchInfo?.isLocal).toBe(true);
      // Should have called getLocalWorkspaceName with the sanitized name
      expect(getLocalWorkspaceName).toHaveBeenCalledWith("my_preview", "/test");
    });
  });
});
