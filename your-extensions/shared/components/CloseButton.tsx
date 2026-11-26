import {Button} from "jimu-ui";
import {CloseOutlined} from "../../../jimu-icons/outlined/editor/close";
import {React} from "jimu-core";

export const CloseButton = ({handleClick, disabled = false}: {handleClick: (open: boolean) => void, disabled?: boolean}) => {
    return (
        <Button
            icon
            size="xs"
            disabled={disabled}
            style={{
                position: 'absolute',
                top: 0,
                right: 0,
                border: 'none',
                background: 'transparent',
                padding: '12px',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.4 : 1
            }}
            onClick={() => handleClick(false)}
            title="Κλείσιμο"
            aria-label="Κλείσιμο"
        >
            <CloseOutlined width={16} height={16}/>
        </Button>
    )
}
