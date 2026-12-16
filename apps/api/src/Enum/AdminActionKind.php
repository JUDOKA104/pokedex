<?php

declare(strict_types=1);

namespace App\Enum;

enum AdminActionKind: string
{
    case SignOut = 'sign_out';
    case Suspend = 'suspend';
    case Reactivate = 'reactivate';
    case Delete = 'delete';
    case Unshare = 'unshare';
    case GrantAdmin = 'grant_admin';
    case RevokeAdmin = 'revoke_admin';
}
