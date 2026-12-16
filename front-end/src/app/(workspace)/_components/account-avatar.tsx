import Image from "next/image";
import type { Account } from "@/lib/sell-room";
import { Icon } from "./workspace-icons";

export function AccountAvatar({
  account,
  size,
}: {
  account: Account;
  size: number;
}) {
  return (
    <span className="account-avatar">
      {account.photo_url ? (
        <Image
          src={account.photo_url}
          alt=""
          width={size}
          height={size}
          unoptimized
        />
      ) : (
        <Icon name="user-round" />
      )}
    </span>
  );
}
