import { NavigationIcon } from "./AccountLayout";
import { ProfileLink, type ProfileTarget } from "./ProfileLink";
import "./achievement-action.css";

type Props = { kind: ProfileTarget["kind"] } & (
  | { id: string; onClick?: never }
  | { id?: never; onClick: () => void }
);

export function AchievementAction(props: Props) {
  const team = props.kind === "teams";
  const className = `achievement-action achievement-action--${team ? "team" : "player"}`;
  const content = <>
    <span className="achievement-action__icon"><NavigationIcon name={team ? "trophy" : "ranking"} /></span>
    <span>{team ? "Xem thành tích đội bóng" : "Xem thành tích cá nhân"}</span>
    <span className="achievement-action__arrow" aria-hidden="true">→</span>
  </>;

  if (props.id !== undefined) {
    return <ProfileLink kind={props.kind} id={props.id} tab="achievements" className={className}>{content}</ProfileLink>;
  }

  return <button type="button" className={className} onClick={props.onClick}>{content}</button>;
}
