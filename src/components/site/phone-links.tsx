import { Fragment } from "react";

export function salesPhones(...configured: (string | null | undefined)[]) {
  return ["+91 9541424317", "+91 8813881451", ...configured].filter(Boolean).join(", ");
}

export function PhoneLinks({ value }: { value: string }) {
  const numbers = [...new Set(value.split(/[,;/|]+/).map(part => part.replace(/[^+0-9]/g, ""))
    .filter(Boolean).map(number => /^\d{10}$/.test(number) ? "+91" + number : number))];
  return <>{numbers.map((number, index) => (
    <Fragment key={number}>{index > 0 && <span aria-hidden="true"> · </span>}
      <a href={`tel:${number}`}>{number.replace(/^\+91(\d{10})$/, "+91 $1")}</a>
    </Fragment>
  ))}</>;
}
