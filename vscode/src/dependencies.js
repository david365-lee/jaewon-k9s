'use strict';
const installer = require('./installer');

const labels = {
  en: ['Required program could not be run', 'Installation guide', 'Configure path', 'Retry'],
  ko: ['필수 프로그램을 실행할 수 없습니다', '설치 안내', '실행 경로 설정', '다시 확인'],
  ja: ['必須プログラムを実行できません', 'インストール案内', '実行パス設定', '再確認'],
  'zh-cn': ['无法运行必需程序', '安装指南', '设置执行路径', '重试']
};

async function ensureDependencies(vscode, execute, options = {}) {
  options.paths ||= {};
  const locale = vscode.env.language.toLowerCase();
  const text = labels[locale.startsWith('ko') ? 'ko' : locale.startsWith('ja') ? 'ja' :
    locale === 'zh-cn' || locale.startsWith('zh-hans') ? 'zh-cn' : 'en'];
  for (const dependency of [
    { name: 'K9s', key: 'k9sPath', fallback: 'k9s', args: ['version'], url: 'https://k9scli.io/topics/install/' },
    { name: 'kubectl', key: 'kubectlPath', fallback: 'kubectl', args: ['version', '--client=true'], url: 'https://kubernetes.io/docs/tasks/tools/' }
  ]) {
    let attemptedInstall = false;
    for (;;) {
      const config = vscode.workspace.getConfiguration('jaewonK9s');
      const configured = config.get(dependency.key, dependency.fallback);
      if (configured !== dependency.fallback) delete options.paths[dependency.key];
      const executable = options.paths?.[dependency.key] || configured;
      try {
        await execute(executable, dependency.args, config.get('commandTimeout', 15000));
        break;
      } catch (error) {
        if (options.root && configured === dependency.fallback && !attemptedInstall && error.code === 'ENOENT') {
          attemptedInstall = true;
          try {
            const managed = installer.managedPath(options.root, dependency.fallback);
            try {
              await execute(managed, dependency.args, config.get('commandTimeout', 15000));
              options.paths[dependency.key] = managed;
              break;
            } catch (managedError) {
              if (managedError.code !== 'ENOENT') throw managedError;
            }
            const title = locale.startsWith('ko') ? `${dependency.name} 자동 설치 중…` : `Installing ${dependency.name}…`;
            const installed = await vscode.window.withProgress(
              { location: vscode.ProgressLocation.Notification, title, cancellable: false },
              () => (options.install || installer.install)(options.root, dependency.fallback)
            );
            await execute(installed, dependency.args, config.get('commandTimeout', 15000));
            options.paths[dependency.key] = installed;
            break;
          } catch (installError) { error = installError; }
        }
        const action = await vscode.window.showWarningMessage(
          `Jaewon K9s: ${text[0]}: ${dependency.name} (${executable}). ${error.message}`,
          text[1], text[2], text[3]
        );
        if (action === text[3]) { attemptedInstall = false; continue; }
        if (action === text[1]) await vscode.env.openExternal(vscode.Uri.parse(dependency.url));
        if (action === text[2]) await vscode.commands.executeCommand(
          'workbench.action.openSettings', `jaewonK9s.${dependency.key}`
        );
        return false;
      }
    }
  }
  return true;
}

module.exports = { ensureDependencies };
