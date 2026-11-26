import React from "react";
import { Button, Icon } from "jimu-ui";
import layersReferenceIcon from "./../assets/layers-reference.svg";

const CustomIconButton = ({ handleModal, locale }) => {
  return (
    <Button
      className="exbmap-ui-tool esri-widget--button"
      title={
        locale === "el"
          ? "Λήψη GeoTIFF και μεταδεδομένων"
          : "Download GeoTIFF and metadata"
      }
      style={{
        width: 32,
        height: 32,
        padding: 0,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
      }}
      size="sm"
      icon
      type="default"
      onClick={() => handleModal(true)}
    >
      <Icon icon={layersReferenceIcon} size={16} color="#2b2b2b" />
    </Button>
  );
};

export default CustomIconButton;
