sap.ui.define(['sap/ui/core/mvc/Controller',
    "sap/suite/ui/generic/template/extensionAPI/extensionAPI",
    "sap/ui/model/json/JSONModel"
], function (Controller, GenericExtensionAPI, JSONModel) {
    'use strict';

    return {
        onInit: function (oEvent) {
            let that = this;
            //this.oTables = {};
            const sRespTable = "::com.sap.vocabularies.UI.v1.LineItem::responsiveTable";
            const sBindInfo = "items";
            const sCustModel = "sCustData", sItemAgg = "items", sItemTxt = "text", sBlankTime = "T00:00:00Z";

            GenericExtensionAPI.getExtensionAPIPromise(this.getView()).then(function (oExtensionAPI) {
                that.ExtensionAPI = oExtensionAPI;
                oExtensionAPI.attachPageDataLoaded(function (oEvent) {
                    //Get properties of the entity displayed on page
                    let oPageData = oEvent.context.getModel().getProperty(oEvent.context.sPath);
                    let aTableBindings = [];

                    //Loop thru all property names
                    Object.keys(oPageData).forEach((sObjKey) => {
                        //Does the property name start with the special identifier `JSON`
                        if (sObjKey.startsWith("JSON")) {
                            //Find the corresponding navigation property name
                            let sIntTable = sObjKey.substring(4);
                            //Build the Smarttable Id and find the Smarttable reference from UI                                                 
                            let oIntTable = that.getView().byId(that.getView().getId() + "--" + sIntTable + sRespTable);
                            if (oIntTable !== undefined) {
                                //Get standard Binding information
                                let oOrgBinding = oIntTable.getBindingInfo(sBindInfo);

                                //Find all Date fields in the Entity Type
                                let aDateProps = [];
                                oOrgBinding.binding.oEntityType.property.forEach((oProp) => {
                                    if (oProp.type === "Edm.DateTime" || oProp.type === "Edm.DateTimeOffset")
                                        aDateProps.push(oProp.name);
                                });

                                //Special treatment for Date fields
                                const fDateFinder = function (sField, sValue) {
                                    if (aDateProps.includes(sField)) {
                                        return new Date(sValue + sBlankTime);
                                    } else if (typeof sValue !== 'object') {
                                        try {
                                            return sValue.toString();
                                        } catch (oErr) {
                                            return sValue;
                                        }
                                    } else {
                                        return sValue;
                                    }
                                };

                                //Convert each JSON string into arrays
                                oPageData[sIntTable] = JSON.parse(oPageData[sObjKey], fDateFinder);

                                //Store this information for later
                                oOrgBinding.model = sCustModel;
                                aTableBindings.push({ table: sIntTable, binding: oOrgBinding });

                                //Binding need to be adjusted only once on UI
                                if (that.bindingChanged === undefined) {
                                    if (oOrgBinding.template !== null) {
                                        //The standard Binding must be changed to point to custom Json model
                                        oOrgBinding.template.getCells().forEach((oCell) => {
                                            //Loop through each binding/mapping, and add the custom Json model name to path
                                            if (oCell.getDisplay().getBindingInfo(sItemTxt) !== undefined) {
                                                oCell.getDisplay().getBindingInfo(sItemTxt).parts.forEach((oPart) => {
                                                    oPart.path = sCustModel + ">" + oPart.path;
                                                });
                                            }
                                            //Some are not just direct text items, they are aggregations. e.g Amount + Currency 
                                            if (oCell.getDisplay().getAggregation(sItemAgg) !== null) {
                                                oCell.getDisplay().getAggregation(sItemAgg).forEach((oAgItm) => {
                                                    oAgItm.getBindingInfo(sItemTxt).parts.forEach((oPart) => {
                                                        oPart.path = sCustModel + ">" + oPart.path;
                                                    });
                                                });
                                            }
                                        });
                                    }

                                    oIntTable.setGrowing(false);
                                    oIntTable.getParent().setUseTablePersonalisation(false);
                                    oIntTable.getParent().setEnableExport(true);
                                    oIntTable.getParent().setShowFullScreenButton(true);

                                    //Change binding of table to point to custom Json model
                                    oIntTable.bindAggregation(sBindInfo, {
                                        path: sCustModel + ">/" + sIntTable,
                                        template: oOrgBinding.template,
                                        templateShareable: false
                                    });

                                    oIntTable.getParent().setTableBindingPath(sCustModel + ">/" + sIntTable);
                                }
                            }
                        }
                    });

                    //To ensure singularity
                    that.bindingChanged = true;

                    let oNewModel = new JSONModel(oPageData);
                    //Attach the custom Json data model to view
                    that.getView().setModel(oNewModel, sCustModel);

                    aTableBindings.forEach((oBinding) => {
                        //Fire events to mark table as completely loaded. This enables buttons on toolbar
                        oBinding.binding.events.dataReceived();
                    });
                });
            });
        }
    };
});