export class PlatformError extends Error {
  status: number;
  code: string;
  extra?: Record<string, unknown>;

  constructor(status: number, code: string, message: string, extra?: Record<string, unknown>) {
    super(message);
    this.name = 'PlatformError';
    this.status = status;
    this.code = code;
    this.extra = extra;
  }
}

export class AuthError extends Error {
  status: number;
  code: string;

  constructor(status: number, code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.status = status;
    this.code = code;
  }
}

export function mapPlatformErrorToAuthError(err: unknown): AuthError {
  if (err instanceof AuthError) {
    return err;
  }
  if (!(err instanceof PlatformError)) {
    return new AuthError(502, 'PLATFORM_ERROR', '成员验证失败，请稍后重试');
  }

  if (err.status === 0 || err.code === 'CIRCUIT_OPEN' || err.code === 'TIMEOUT' || err.code === 'NETWORK_ERROR') {
    return new AuthError(503, 'PLATFORM_UNAVAILABLE', '个性化学习平台验证服务暂时不可用，请稍后重试');
  }

  if (err.code === 'BAD_RESPONSE') {
    return new AuthError(502, 'BAD_RESPONSE', '平台返回数据格式异常，请稍后重试或联系管理员');
  }

  switch (err.code) {
    case 'MISSING_FIELDS':
      return new AuthError(400, 'MISSING_FIELDS', '请输入用户名和密码');
    case 'INVALID_CREDENTIALS': {
      const hasSec = Boolean(err.extra?.hasSecurityQuestions);
      return new AuthError(
        401,
        'INVALID_CREDENTIALS',
        hasSec
          ? '账号或密码错误，可前往个性化学习平台通过密保找回密码'
          : '账号或密码错误'
      );
    }
    case 'TOKEN_EXPIRED':
    case 'INVALID_TOKEN':
    case 'NO_TOKEN':
    case 'SESSION_REPLACED':
      return new AuthError(401, err.code, '平台登录已过期或已在其他设备登录，请回到平台重新进入');
    case 'APPLICATION_PENDING':
      return new AuthError(403, 'APPLICATION_PENDING', '您的平台账号仍在审核中，请等待审核通过后再登录');
    case 'APPLICATION_REJECTED':
      return new AuthError(403, 'APPLICATION_REJECTED', '您的平台账号申请未通过，请联系平台管理员');
    case 'WEAK_PASSWORD':
      return new AuthError(400, 'WEAK_PASSWORD', '新密码长度至少为 6 位');
    case 'INVALID_PASSWORD':
      return new AuthError(400, 'INVALID_PASSWORD', '原密码不正确');
    case 'FORBIDDEN':
      return new AuthError(403, 'FORBIDDEN', err.message || '无权访问该资源');
    default:
      if (err.status === 429) {
        return new AuthError(429, 'RATE_LIMITED', '平台登录请求过于频繁，请稍后再试');
      }
      if (err.status === 401) {
        return new AuthError(401, 'UNAUTHORIZED', err.message || '平台认证失败');
      }
      if (err.status === 403) {
        return new AuthError(403, 'FORBIDDEN', err.message || '没有权限访问');
      }
      return new AuthError(502, err.code || 'PLATFORM_ERROR', err.message || '成员验证失败');
  }
}
