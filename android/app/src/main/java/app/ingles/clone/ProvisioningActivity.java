package app.ingles.clone;

import android.app.Activity;
import android.app.admin.DevicePolicyManager;
import android.content.Intent;
import android.os.Bundle;

/** Etapas do Android ao criar o Espaço Inglês (perfil de trabalho). */
public class ProvisioningActivity extends Activity {
    @Override
    protected void onCreate(Bundle b) {
        super.onCreate(b);
        String action = getIntent() == null ? null : getIntent().getAction();
        if (DevicePolicyManager.ACTION_GET_PROVISIONING_MODE.equals(action)) {
            Intent r = new Intent();
            r.putExtra(DevicePolicyManager.EXTRA_PROVISIONING_MODE, DevicePolicyManager.PROVISIONING_MODE_MANAGED_PROFILE);
            setResult(RESULT_OK, r);
        } else if (DevicePolicyManager.ACTION_ADMIN_POLICY_COMPLIANCE.equals(action)) {
            setResult(RESULT_OK);
        } else {
            ProfileSetup.finish(this);
            setResult(RESULT_OK);
        }
        finish();
    }
}
