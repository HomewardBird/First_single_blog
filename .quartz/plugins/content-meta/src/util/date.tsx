import { getDate } from "@quartz-community/utils/sort";

interface Props {
  date: Date;
  locale?: string;
}

export { getDate };

export function DateComponent({ date, locale }: Props) {
  return <time datetime={date.toISOString()}>{date.toLocaleDateString(locale, { dateStyle: "long", timeZone: "Asia/Shanghai" })}</time>;
}
